const { query } = require('../db');

exports.getAll = async (req, res, next) => {
  try {
    const { department, status, search, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (department) {
      params.push(department);
      conditions.push(`d.name ILIKE $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`p.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(p.first_name ILIKE $${params.length} OR p.last_name ILIKE $${params.length} OR p.mrn ILIKE $${params.length})`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countResult = await query(
      `SELECT COUNT(*) FROM patients p LEFT JOIN departments d ON p.department_id = d.id ${where}`,
      params
    );

    params.push(limit, offset);
    const dataResult = await query(`
      SELECT
        p.id,
        p.mrn,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.status,
        p.admitted_at,
        p.discharged_at,
        d.name AS department,
        d.code AS dept_code,
        -- visit_kind: inpatient if they have an admission record, outpatient otherwise
        CASE WHEN p.admitted_at IS NOT NULL THEN 'inpatient' ELSE 'outpatient' END AS visit_kind,
        -- room number from most recent hospital_admissions record
        (
          SELECT ha.room_number
          FROM hospital_admissions ha
          WHERE ha.patient_id = p.id
          ORDER BY ha.admitted_at DESC
          LIMIT 1
        ) AS room_number,
        -- assigned doctor from most recent admission
        (
          SELECT doc.name
          FROM hospital_admissions ha
          JOIN doctors doc ON ha.doctor_id = doc.id
          WHERE ha.patient_id = p.id
          ORDER BY ha.admitted_at DESC
          LIMIT 1
        ) AS assigned_doctor,
        -- most recent appointment info
        (
          SELECT a.appointment_date
          FROM appointments a
          WHERE a.patient_id = p.id
          ORDER BY a.appointment_date DESC
          LIMIT 1
        ) AS last_visit_date,
        (
          SELECT a.visit_type
          FROM appointments a
          WHERE a.patient_id = p.id
          ORDER BY a.appointment_date DESC
          LIMIT 1
        ) AS last_visit_type
      FROM patients p
      LEFT JOIN departments d ON p.department_id = d.id
      ${where}
      ORDER BY
        -- Currently admitted inpatients first, then by creation time
        CASE WHEN p.admitted_at IS NOT NULL AND p.discharged_at IS NULL THEN 0 ELSE 1 END,
        p.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);

    res.json({
      success: true,
      data: {
        data: dataResult.rows,
        pagination: {
          total: parseInt(countResult.rows[0].count),
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(countResult.rows[0].count / limit)
        }
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const {
      first_name, last_name, date_of_birth, gender,
      phone, email, address, insurance_provider,
      department_id, visit_type,
      // inpatient fields
      admitted_at, admission_reason, room_number
    } = req.body;

    if (!first_name || !last_name || !date_of_birth || !gender) {
      return res.status(400).json({ success: false, message: 'First name, last name, date of birth, and gender are required.' });
    }

    // Generate next MRN
    const mrnResult = await query(`
      SELECT mrn FROM patients ORDER BY mrn DESC LIMIT 1
    `);
    let nextMrn = 'MRN00001';
    if (mrnResult.rows.length > 0) {
      const last = mrnResult.rows[0].mrn;
      const num = parseInt(last.replace('MRN', '')) + 1;
      nextMrn = 'MRN' + String(num).padStart(5, '0');
    }

    const isInpatient = visit_type === 'inpatient';
    const status = isInpatient ? 'active' : 'stable';
    const admitTs = isInpatient && admitted_at ? admitted_at : (isInpatient ? new Date().toISOString() : null);

    const result = await query(`
      INSERT INTO patients
        (mrn, first_name, last_name, date_of_birth, gender,
         phone, email, address, insurance_provider,
         department_id, status, admitted_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      RETURNING *
    `, [
      nextMrn, first_name, last_name, date_of_birth, gender,
      phone || null, email || null, address || null, insurance_provider || null,
      department_id || null, status, admitTs
    ]);

    const patient = result.rows[0];

    // If inpatient, create a hospital_admissions record
    if (isInpatient) {
      await query(`
        INSERT INTO hospital_admissions
          (patient_id, department_id, admitted_at, room_number, admission_reason, discharge_status)
        VALUES ($1,$2,$3,$4,$5,'active')
      `, [patient.id, department_id || null, admitTs, room_number || null, admission_reason || null]);
    }

    res.status(201).json({ success: true, data: patient });
  } catch (err) {
    next(err);
  }
};

exports.getOne = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT
        p.*,
        d.name AS department,
        d.code AS dept_code,
        d.location,
        CASE WHEN p.admitted_at IS NOT NULL THEN 'inpatient' ELSE 'outpatient' END AS visit_kind
      FROM patients p
      LEFT JOIN departments d ON p.department_id = d.id
      WHERE p.id = $1
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient not found' });
    }

    const patient = result.rows[0];

    // Hospital admissions (inpatient stays)
    const admissions = await query(`
      SELECT
        ha.*,
        doc.name  AS doctor_name,
        dept.name AS dept_name
      FROM hospital_admissions ha
      LEFT JOIN doctors     doc  ON ha.doctor_id     = doc.id
      LEFT JOIN departments dept ON ha.department_id = dept.id
      WHERE ha.patient_id = $1
      ORDER BY ha.admitted_at DESC
    `, [req.params.id]);

    // Recent outpatient appointments
    const appts = await query(`
      SELECT a.*, d.name AS department
      FROM appointments a
      LEFT JOIN departments d ON a.department_id = d.id
      WHERE a.patient_id = $1
      ORDER BY a.appointment_date DESC
      LIMIT 10
    `, [req.params.id]);

    res.json({
      success: true,
      data: {
        ...patient,
        admissions:   admissions.rows,
        appointments: appts.rows
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.discharge = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { discharged_at, discharge_status = 'recovered', notes } = req.body;

    const dischargeTs = discharged_at || new Date().toISOString();

    // Check patient exists and is currently admitted
    const check = await query(
      `SELECT id, admitted_at, discharged_at FROM patients WHERE id = $1`,
      [id]
    );
    if (check.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Patient not found.' });
    }
    if (!check.rows[0].admitted_at) {
      return res.status(400).json({ success: false, message: 'Patient is not an inpatient.' });
    }
    if (check.rows[0].discharged_at) {
      return res.status(400).json({ success: false, message: 'Patient is already discharged.' });
    }

    // Update patients table
    const result = await query(
      `UPDATE patients SET discharged_at = $1, status = 'discharged' WHERE id = $2 RETURNING *`,
      [dischargeTs, id]
    );

    // Update hospital_admissions (most recent active admission)
    await query(`
      UPDATE hospital_admissions
      SET discharged_at = $1, discharge_status = $2
      WHERE patient_id = $3 AND discharged_at IS NULL
    `, [dischargeTs, discharge_status, id]);

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const stats = await query(`
      SELECT
        COUNT(*)                                                              AS total,
        -- Active patients = currently admitted (admitted but not discharged)
        COUNT(*) FILTER (WHERE admitted_at IS NOT NULL AND discharged_at IS NULL)  AS active,
        -- Critical = admitted patients with critical status
        COUNT(*) FILTER (WHERE status = 'critical' AND admitted_at IS NOT NULL AND discharged_at IS NULL) AS critical,
        -- Stable = admitted, stable status
        COUNT(*) FILTER (WHERE status = 'stable'   AND admitted_at IS NOT NULL AND discharged_at IS NULL) AS stable,
        -- Discharged = patients whose discharged_at was set (any time)
        COUNT(*) FILTER (WHERE discharged_at IS NOT NULL)                    AS discharged,
        -- Admitted today
        COUNT(*) FILTER (WHERE admitted_at >= CURRENT_DATE AND admitted_at < CURRENT_DATE + INTERVAL '1 day')
                                                                             AS admitted_today,
        -- Discharged today
        COUNT(*) FILTER (WHERE discharged_at >= CURRENT_DATE AND discharged_at < CURRENT_DATE + INTERVAL '1 day')
                                                                             AS discharged_today
      FROM patients
    `);

    const byDept = await query(`
      SELECT
        d.name                                                       AS department,
        COUNT(p.id)                                                  AS count,
        COUNT(p.id) FILTER (WHERE p.status = 'critical'
                            AND p.admitted_at IS NOT NULL
                            AND p.discharged_at IS NULL)             AS critical,
        COUNT(p.id) FILTER (WHERE p.admitted_at IS NOT NULL
                            AND p.discharged_at IS NULL)             AS currently_admitted
      FROM departments d
      LEFT JOIN patients p ON p.department_id = d.id
      GROUP BY d.name
      ORDER BY count DESC
    `);

    res.json({ success: true, data: { summary: stats.rows[0], byDepartment: byDept.rows } });
  } catch (err) {
    next(err);
  }
};
