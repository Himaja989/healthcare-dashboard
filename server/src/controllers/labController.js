const { query } = require('../db');

exports.getCatalog = async (req, res, next) => {
  try {
    const result = await query(`SELECT * FROM lab_test_catalog ORDER BY category, name`);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

exports.getOrders = async (req, res, next) => {
  try {
    const { status, priority, page = 1, limit = 20 } = req.query;
    const conditions = [];
    const params = [];

    if (status)   { params.push(status);   conditions.push(`lo.status = $${params.length}`); }
    if (priority) { params.push(priority); conditions.push(`lo.priority = $${params.length}`); }

    const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const count = await query(`SELECT COUNT(*) FROM lab_orders lo ${where}`, params);
    params.push(limit, offset);

    const result = await query(`
      SELECT lo.id, lo.ordered_at, lo.status, lo.priority, lo.notes,
             p.first_name || ' ' || p.last_name AS patient_name, p.mrn,
             doc.name AS doctor_name,
             d.name AS department,
             (SELECT COUNT(*) FROM lab_results lr WHERE lr.order_id = lo.id) AS result_count,
             (SELECT COUNT(*) FROM lab_results lr WHERE lr.order_id = lo.id AND lr.is_abnormal) AS abnormal_count
      FROM lab_orders lo
      LEFT JOIN patients    p   ON lo.patient_id    = p.id
      LEFT JOIN doctors     doc ON lo.doctor_id     = doc.id
      LEFT JOIN departments d   ON lo.department_id = d.id
      ${where}
      ORDER BY lo.ordered_at DESC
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

exports.getOrderById = async (req, res, next) => {
  try {
    const order = await query(`
      SELECT lo.*, p.first_name || ' ' || p.last_name AS patient_name, p.mrn,
             doc.name AS doctor_name, d.name AS department
      FROM lab_orders lo
      LEFT JOIN patients    p   ON lo.patient_id    = p.id
      LEFT JOIN doctors     doc ON lo.doctor_id     = doc.id
      LEFT JOIN departments d   ON lo.department_id = d.id
      WHERE lo.id = $1
    `, [req.params.id]);

    if (!order.rows.length) return res.status(404).json({ success: false, message: 'Order not found.' });

    const results = await query(
      `SELECT * FROM lab_results WHERE order_id = $1 ORDER BY reported_at`,
      [req.params.id]
    );

    res.json({ success: true, data: { ...order.rows[0], results: results.rows } });
  } catch (err) { next(err); }
};

exports.getStats = async (req, res, next) => {
  try {
    const summary = await query(`
      SELECT
        COUNT(*)                                                        AS total_orders,
        COUNT(*) FILTER (WHERE status = 'pending')                     AS pending,
        COUNT(*) FILTER (WHERE status = 'processing')                  AS processing,
        COUNT(*) FILTER (WHERE status = 'completed')                   AS completed,
        COUNT(*) FILTER (WHERE ordered_at::date = CURRENT_DATE)        AS today_orders,
        COUNT(*) FILTER (WHERE priority IN ('urgent','stat'))          AS urgent_count
      FROM lab_orders
    `);
    const abnormal = await query(`SELECT COUNT(*) AS total FROM lab_results WHERE is_abnormal = TRUE`);
    res.json({ success: true, data: { ...summary.rows[0], abnormal_results: abnormal.rows[0].total } });
  } catch (err) { next(err); }
};

exports.createOrder = async (req, res, next) => {
  try {
    const { patient_id, doctor_id, department_id, priority = 'normal', notes } = req.body;
    if (!patient_id) return res.status(400).json({ success: false, message: 'patient_id is required.' });

    const result = await query(`
      INSERT INTO lab_orders (patient_id, doctor_id, department_id, priority, notes)
      VALUES ($1,$2,$3,$4,$5) RETURNING *
    `, [patient_id, doctor_id || null, department_id || null, priority, notes || null]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.enterResults = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { results = [] } = req.body;

    const order = await query(`SELECT id FROM lab_orders WHERE id = $1`, [id]);
    if (!order.rows.length) return res.status(404).json({ success: false, message: 'Order not found.' });

    await query(`DELETE FROM lab_results WHERE order_id = $1`, [id]);

    for (const r of results) {
      await query(`
        INSERT INTO lab_results (order_id, test_id, test_name, value, unit, normal_range, is_abnormal)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
      `, [id, r.test_id || null, r.test_name, r.value, r.unit || '', r.normal_range || '', r.is_abnormal || false]);
    }

    await query(`UPDATE lab_orders SET status = 'completed' WHERE id = $1`, [id]);
    res.json({ success: true, message: 'Results saved.' });
  } catch (err) { next(err); }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const { id }     = req.params;
    const { status } = req.body;
    const result = await query(
      `UPDATE lab_orders SET status = $1 WHERE id = $2 RETURNING *`,
      [status, id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Order not found.' });
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};
