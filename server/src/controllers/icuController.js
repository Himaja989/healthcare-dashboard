const { query } = require('../db');

exports.getBeds = async (req, res, next) => {
  try {
    const { ward, status } = req.query;
    const conditions = [];
    const params = [];

    if (ward)   { params.push(ward);   conditions.push(`ib.ward = $${params.length}`); }
    if (status) { params.push(status); conditions.push(`ib.status = $${params.length}`); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(`
      SELECT ib.*,
             p.first_name || ' ' || p.last_name AS patient_name,
             p.mrn, p.status AS patient_status, p.date_of_birth,
             EXTRACT(EPOCH FROM (NOW() - ib.admitted_at))/3600 AS hours_in_icu
      FROM icu_beds ib
      LEFT JOIN patients p ON ib.patient_id = p.id
      ${where}
      ORDER BY ib.ward, ib.bed_number
    `, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

exports.getStats = async (req, res, next) => {
  try {
    const stats = await query(`
      SELECT
        COUNT(*)                                              AS total_beds,
        COUNT(*) FILTER (WHERE status = 'available')         AS available,
        COUNT(*) FILTER (WHERE status = 'occupied')          AS occupied,
        COUNT(*) FILTER (WHERE status = 'maintenance')       AS maintenance,
        COUNT(*) FILTER (WHERE status = 'reserved')          AS reserved,
        COUNT(*) FILTER (WHERE ventilator AND status = 'available') AS ventilators_free,
        ROUND(
          COUNT(*) FILTER (WHERE status = 'occupied')::numeric /
          NULLIF(COUNT(*) FILTER (WHERE status != 'maintenance'), 0) * 100, 1
        ) AS occupancy_rate
      FROM icu_beds
    `);
    const byWard = await query(`
      SELECT ward,
             COUNT(*)                                        AS total,
             COUNT(*) FILTER (WHERE status = 'available')   AS available,
             COUNT(*) FILTER (WHERE status = 'occupied')    AS occupied
      FROM icu_beds
      GROUP BY ward ORDER BY ward
    `);
    res.json({ success: true, data: { summary: stats.rows[0], byWard: byWard.rows } });
  } catch (err) { next(err); }
};

exports.assignBed = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { patient_id, notes } = req.body;

    const bed = await query(`SELECT * FROM icu_beds WHERE id = $1`, [id]);
    if (!bed.rows.length) return res.status(404).json({ success: false, message: 'Bed not found.' });
    if (bed.rows[0].status === 'occupied') {
      return res.status(400).json({ success: false, message: 'Bed is already occupied.' });
    }

    const result = await query(`
      UPDATE icu_beds
      SET status = 'occupied', patient_id = $1, admitted_at = NOW(), notes = $2, updated_at = NOW()
      WHERE id = $3 RETURNING *
    `, [patient_id, notes || null, id]);

    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.releaseBed = async (req, res, next) => {
  try {
    const { id } = req.params;
    const result = await query(`
      UPDATE icu_beds
      SET status = 'available', patient_id = NULL, admitted_at = NULL, notes = NULL, updated_at = NOW()
      WHERE id = $1 RETURNING *
    `, [id]);
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Bed not found.' });
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.updateBedStatus = async (req, res, next) => {
  try {
    const { id }     = req.params;
    const { status } = req.body;
    const result = await query(
      `UPDATE icu_beds SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Bed not found.' });
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};
