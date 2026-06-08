const { query } = require('../db');

// GET /api/doctors
exports.getAll = async (req, res, next) => {
  try {
    const { department, status, date_from, date_to } = req.query;

    // Doctor-level WHERE conditions
    const docConditions = ['1=1'];
    const docParams = [];

    if (department) {
      docParams.push(department);
      docConditions.push(`dept.name ILIKE $${docParams.length}`);
    }
    if (status) {
      docParams.push(status);
      docConditions.push(`doc.status = $${docParams.length}`);
    }

    const where = docConditions.join(' AND ');

    // Date filter applied to appointment JOIN ON clause (not WHERE, so doctors with 0 appts still appear)
    let apptDateFilter = '';
    const apptParams = [...docParams];
    if (date_from) {
      apptParams.push(date_from);
      apptDateFilter += ` AND a.appointment_date >= $${apptParams.length}`;
    }
    if (date_to) {
      apptParams.push(date_to);
      apptDateFilter += ` AND a.appointment_date <= $${apptParams.length}`;
    }

    const offDutyJoin   = '';
    const offDutySelect = 'FALSE AS is_off_duty';
    const offDutyGroup  = '';

    const result = await query(`
      SELECT
        doc.id,
        doc.name,
        doc.short_name,
        doc.specialization,
        doc.email,
        doc.phone,
        doc.experience_years,
        doc.status,
        doc.leave_start_date,
        doc.leave_reason,
        dept.name AS department,
        dept.code AS dept_code,

        -- Unique patients who had ANY appointment in the selected window
        COUNT(DISTINCT a.patient_id)                                    AS total_patients,

        -- Patients SEEN = completed appointments only (doctors actually treated them)
        COUNT(a.id) FILTER (WHERE a.status = 'completed')               AS patients_seen,

        -- All appointments (all statuses) in the window
        COUNT(a.id)                                                     AS total_appointments,

        -- Cancelled + no-show for info
        COUNT(a.id) FILTER (WHERE a.status IN ('cancelled','no-show'))  AS cancelled_appointments,

        -- Avg wait only from completed appointments with a recorded wait time
        ROUND(
          AVG(a.wait_time_minutes)
            FILTER (WHERE a.status = 'completed' AND a.wait_time_minutes > 0)::NUMERIC,
          1
        ) AS avg_wait,

        ${offDutySelect}
      FROM doctors doc
      LEFT JOIN departments dept ON doc.department_id = dept.id
      ${offDutyJoin}
      LEFT JOIN appointments a
        ON (a.doctor_id = doc.id OR a.doctor_name = doc.short_name)
        AND (
          doc.status != 'on-leave'
          OR doc.leave_start_date IS NULL
          OR a.appointment_date < doc.leave_start_date
        )
        ${apptDateFilter}
      WHERE ${where}
      GROUP BY
        doc.id, doc.name, doc.short_name, doc.specialization,
        doc.email, doc.phone, doc.experience_years, doc.status,
        doc.leave_start_date, doc.leave_reason,
        dept.name, dept.code
        ${offDutyGroup}
      ORDER BY doc.name
    `, apptParams);

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
};

// GET /api/doctors/stats
exports.getStats = async (req, res, next) => {
  try {
    const summary = await query(`
      SELECT
        COUNT(*)                                          AS total,
        COUNT(*) FILTER (WHERE status = 'active')        AS active,
        COUNT(*) FILTER (WHERE status = 'on-leave')      AS on_leave,
        COUNT(*) FILTER (WHERE status = 'inactive')      AS inactive
      FROM doctors
    `);

    const bySpecialization = await query(`
      SELECT specialization, COUNT(*) AS count
      FROM doctors
      GROUP BY specialization
      ORDER BY count DESC
    `);

    res.json({
      success: true,
      data: { summary: summary.rows[0], bySpecialization: bySpecialization.rows }
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/doctors/:id
exports.getOne = async (req, res, next) => {
  try {
    // Doctor basic info
    const docResult = await query(`
      SELECT doc.*, dept.name AS department, dept.code AS dept_code, dept.location
      FROM doctors doc
      LEFT JOIN departments dept ON doc.department_id = dept.id
      WHERE doc.id = $1
    `, [req.params.id]);

    if (docResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Doctor not found' });
    }

    const doctor = docResult.rows[0];

    // Build leave-date filter (safe ISO string, not a raw JS Date)
    const leaveDate = doctor.leave_start_date
      ? new Date(doctor.leave_start_date).toISOString().split('T')[0]
      : null;
    const leaveFilter = (doctor.status === 'on-leave' && leaveDate)
      ? `AND a.appointment_date < '${leaveDate}'`
      : '';

    // Visit-type breakdown (completed counts + avg wait per type)
    const visitBreakdown = await query(`
      SELECT
        a.visit_type,
        COUNT(*)                                                          AS count,
        COUNT(*) FILTER (WHERE a.status = 'completed')                   AS completed,
        ROUND(
          AVG(a.wait_time_minutes)
            FILTER (WHERE a.status = 'completed' AND a.wait_time_minutes > 0)::NUMERIC,
          1
        ) AS avg_wait
      FROM appointments a
      WHERE (a.doctor_id = $1 OR a.doctor_name = $2)
      ${leaveFilter}
      GROUP BY a.visit_type
      ORDER BY count DESC
    `, [req.params.id, doctor.short_name]);

    // Patient list — most recent appointment per patient, with inpatient/outpatient kind
    const patients = await query(`
      SELECT DISTINCT ON (p.id)
        p.id,
        p.mrn,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.status            AS patient_status,
        p.admitted_at,
        p.discharged_at,
        a.appointment_date,
        a.appointment_time,
        a.visit_type,
        a.status            AS appointment_status,
        a.wait_time_minutes,
        CASE
          WHEN p.admitted_at IS NOT NULL THEN 'inpatient'
          ELSE 'outpatient'
        END AS visit_kind
      FROM appointments a
      JOIN patients p ON a.patient_id = p.id
      WHERE (a.doctor_id = $1 OR a.doctor_name = $2)
      ${leaveFilter}
      ORDER BY p.id, a.appointment_date DESC
    `, [req.params.id, doctor.short_name]);

    // 14-day appointment trend
    const trend = await query(`
      SELECT
        appointment_date::text AS date,
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'completed')  AS completed,
        COUNT(*) FILTER (WHERE status = 'cancelled')  AS cancelled,
        ROUND(
          AVG(wait_time_minutes)
            FILTER (WHERE status = 'completed' AND wait_time_minutes > 0)::NUMERIC,
          1
        ) AS avg_wait
      FROM appointments
      WHERE (doctor_id = $1 OR doctor_name = $2)
        AND appointment_date >= NOW() - INTERVAL '14 days'
        ${leaveFilter.replace('a.appointment_date', 'appointment_date')}
      GROUP BY appointment_date
      ORDER BY appointment_date
    `, [req.params.id, doctor.short_name]);

    // Working-day schedule for this doctor
    const schedule = await query(`
      SELECT day_of_week, is_working
      FROM doctor_schedules
      WHERE doctor_id = $1
      ORDER BY day_of_week
    `, [req.params.id]);

    res.json({
      success: true,
      data: {
        ...doctor,
        visitBreakdown: visitBreakdown.rows,
        patients:       patients.rows,
        trend:          trend.rows,
        schedule:       schedule.rows
      }
    });
  } catch (err) {
    next(err);
  }
};
