const { query } = require('../db');

exports.getRooms = async (req, res, next) => {
  try {
    const result = await query(`SELECT * FROM ot_rooms ORDER BY name`);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

exports.getSchedules = async (req, res, next) => {
  try {
    const { date, status, page = 1, limit = 20 } = req.query;
    const conditions = [];
    const params = [];

    if (date)   { params.push(date);   conditions.push(`os.scheduled_date = $${params.length}`); }
    if (status) { params.push(status); conditions.push(`os.status = $${params.length}`); }

    const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;
    const count  = await query(`SELECT COUNT(*) FROM ot_schedules os ${where}`, params);
    params.push(limit, offset);

    const result = await query(`
      SELECT os.id, os.procedure_name, os.scheduled_date, os.scheduled_time,
             os.duration_minutes, os.status, os.anesthesia_type, os.notes,
             p.first_name || ' ' || p.last_name AS patient_name, p.mrn,
             doc.name AS surgeon_name, doc.specialization,
             r.name AS room_name
      FROM ot_schedules os
      LEFT JOIN patients  p   ON os.patient_id = p.id
      LEFT JOIN doctors   doc ON os.doctor_id  = doc.id
      LEFT JOIN ot_rooms  r   ON os.room_id    = r.id
      ${where}
      ORDER BY os.scheduled_date ASC, os.scheduled_time ASC
      LIMIT $${params.length - 1} OFFSET $${params.length}
    `, params);

    res.json({
      success: true,
      data: {
        data: result.rows,
        pagination: {
          total: parseInt(count.rows[0].count),
          page: parseInt(page), limit: parseInt(limit),
          pages: Math.ceil(count.rows[0].count / limit)
        }
      }
    });
  } catch (err) { next(err); }
};

exports.getStats = async (req, res, next) => {
  try {
    const summary = await query(`
      SELECT
        COUNT(*)                                                       AS total,
        COUNT(*) FILTER (WHERE scheduled_date = CURRENT_DATE)         AS today,
        COUNT(*) FILTER (WHERE status = 'scheduled')                  AS scheduled,
        COUNT(*) FILTER (WHERE status = 'in-progress')                AS in_progress,
        COUNT(*) FILTER (WHERE status = 'completed')                  AS completed,
        COUNT(*) FILTER (WHERE scheduled_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 7) AS next_7_days
      FROM ot_schedules
    `);
    const todaySchedule = await query(`
      SELECT os.id, os.procedure_name, os.scheduled_time, os.duration_minutes, os.status, os.anesthesia_type,
             p.first_name || ' ' || p.last_name AS patient_name,
             doc.name AS surgeon_name,
             r.name AS room_name
      FROM ot_schedules os
      LEFT JOIN patients p   ON os.patient_id = p.id
      LEFT JOIN doctors  doc ON os.doctor_id  = doc.id
      LEFT JOIN ot_rooms r   ON os.room_id    = r.id
      WHERE os.scheduled_date = CURRENT_DATE
      ORDER BY os.scheduled_time
    `);
    res.json({ success: true, data: { summary: summary.rows[0], today: todaySchedule.rows } });
  } catch (err) { next(err); }
};

exports.createSchedule = async (req, res, next) => {
  try {
    const {
      patient_id, doctor_id, room_id,
      procedure_name, scheduled_date, scheduled_time,
      duration_minutes = 90, anesthesia_type = 'General', notes
    } = req.body;

    if (!patient_id || !procedure_name || !scheduled_date || !scheduled_time) {
      return res.status(400).json({ success: false, message: 'patient_id, procedure_name, scheduled_date and scheduled_time are required.' });
    }

    const result = await query(`
      INSERT INTO ot_schedules
        (patient_id, doctor_id, room_id, procedure_name, scheduled_date, scheduled_time, duration_minutes, anesthesia_type, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *
    `, [patient_id, doctor_id || null, room_id || null, procedure_name, scheduled_date, scheduled_time, duration_minutes, anesthesia_type, notes || null]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const { id }     = req.params;
    const { status } = req.body;
    const result = await query(
      `UPDATE ot_schedules SET status = $1 WHERE id = $2 RETURNING *`,
      [status, id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Schedule not found.' });
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};
