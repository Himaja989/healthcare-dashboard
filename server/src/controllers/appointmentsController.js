const { query } = require('../db');

exports.getAll = async (req, res, next) => {
  try {
    const { department, status, date_from, date_to, visit_type, page = 1, limit = 20 } = req.query;
    const conditions = [];
    const params = [];

    if (department) {
      params.push(department);
      conditions.push(`d.name ILIKE $${params.length}`);
    }
    if (status) {
      params.push(status);
      conditions.push(`a.status = $${params.length}`);
    }
    if (visit_type) {
      params.push(visit_type);
      conditions.push(`a.visit_type = $${params.length}`);
    }
    if (date_from) {
      params.push(date_from);
      conditions.push(`a.appointment_date >= $${params.length}`);
    }
    if (date_to) {
      params.push(date_to);
      conditions.push(`a.appointment_date <= $${params.length}`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const countResult = await query(
      `SELECT COUNT(*) FROM appointments a LEFT JOIN departments d ON a.department_id = d.id ${where}`,
      params
    );

    params.push(limit, offset);
    const result = await query(`
      SELECT a.id, a.appointment_date, a.appointment_time, a.duration_minutes,
             a.status, a.visit_type, a.wait_time_minutes, a.doctor_name, a.notes,
             p.first_name || ' ' || p.last_name AS patient_name, p.mrn,
             d.name AS department
      FROM appointments a
      LEFT JOIN patients p ON a.patient_id = p.id
      LEFT JOIN departments d ON a.department_id = d.id
      ${where}
      ORDER BY a.appointment_date DESC, a.appointment_time
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);

    res.json({
      success: true,
      data: {
        data: result.rows,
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
      patient_id, doctor_id, department_id,
      appointment_date, appointment_time,
      visit_type = 'consultation', duration_minutes = 30, notes
    } = req.body;

    if (!patient_id || !appointment_date || !appointment_time) {
      return res.status(400).json({ success: false, message: 'patient_id, appointment_date, and appointment_time are required.' });
    }

    // Get doctor's short_name for the doctor_name column
    let doctorName = null;
    if (doctor_id) {
      const d = await query('SELECT short_name FROM doctors WHERE id = $1', [doctor_id]);
      if (d.rows.length > 0) doctorName = d.rows[0].short_name;
    }

    const result = await query(`
      INSERT INTO appointments
        (patient_id, doctor_id, doctor_name, department_id,
         appointment_date, appointment_time, duration_minutes,
         status, visit_type, wait_time_minutes, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7,'scheduled',$8,0,$9)
      RETURNING *
    `, [
      patient_id, doctor_id || null, doctorName, department_id || null,
      appointment_date, appointment_time, duration_minutes,
      visit_type, notes || null
    ]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const { date_from, date_to } = req.query;
    const today = new Date().toISOString().split('T')[0];
    const from = date_from || new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    const to = date_to || today;

    const summary = await query(`
      SELECT
        COUNT(*) AS total,
        COUNT(*) FILTER (WHERE status = 'completed') AS completed,
        COUNT(*) FILTER (WHERE status = 'scheduled') AS scheduled,
        COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled,
        COUNT(*) FILTER (WHERE status = 'no-show') AS no_show,
        ROUND(AVG(wait_time_minutes)::numeric, 1) AS avg_wait_time,
        COUNT(*) FILTER (WHERE appointment_date = $1) AS today_total
      FROM appointments
      WHERE appointment_date BETWEEN $2 AND $3
    `, [today, from, to]);

    const byDay = await query(`
      SELECT appointment_date::text AS date,
             COUNT(*) AS total,
             COUNT(*) FILTER (WHERE status = 'completed') AS completed,
             COUNT(*) FILTER (WHERE status = 'cancelled') AS cancelled,
             ROUND(AVG(wait_time_minutes)::numeric, 1) AS avg_wait
      FROM appointments
      WHERE appointment_date BETWEEN $1 AND $2
      GROUP BY appointment_date
      ORDER BY appointment_date
    `, [from, to]);

    const byType = await query(`
      SELECT visit_type, COUNT(*) AS count,
             ROUND(AVG(wait_time_minutes)::numeric, 1) AS avg_wait
      FROM appointments
      WHERE appointment_date BETWEEN $1 AND $2
      GROUP BY visit_type
      ORDER BY count DESC
    `, [from, to]);

    const byDept = await query(`
      SELECT d.name AS department,
             COUNT(a.id) AS total,
             COUNT(a.id) FILTER (WHERE a.status = 'completed') AS completed,
             ROUND(AVG(a.wait_time_minutes)::numeric, 1) AS avg_wait
      FROM appointments a
      LEFT JOIN departments d ON a.department_id = d.id
      WHERE a.appointment_date BETWEEN $1 AND $2
      GROUP BY d.name
      ORDER BY total DESC
    `, [from, to]);

    res.json({ success: true, data: { summary: summary.rows[0], byDay: byDay.rows, byType: byType.rows, byDepartment: byDept.rows } });
  } catch (err) {
    next(err);
  }
};
