const { query } = require('../db');

exports.getAll = async (req, res, next) => {
  try {
    const { status, date_from, date_to, page = 1, limit = 20 } = req.query;
    const conditions = [];
    const params = [];

    if (status) { params.push(status); conditions.push(`b.status = $${params.length}`); }
    if (date_from) { params.push(date_from); conditions.push(`b.bill_date >= $${params.length}`); }
    if (date_to)   { params.push(date_to);   conditions.push(`b.bill_date <= $${params.length}`); }

    const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const count = await query(
      `SELECT COUNT(*) FROM bills b ${where}`, params
    );
    params.push(limit, offset);
    const result = await query(`
      SELECT b.id, b.bill_number, b.bill_date, b.subtotal, b.tax, b.discount,
             b.total, b.paid_amount, b.status, b.payment_method, b.items, b.notes,
             p.first_name || ' ' || p.last_name AS patient_name, p.mrn
      FROM bills b
      LEFT JOIN patients p ON b.patient_id = p.id
      ${where}
      ORDER BY b.bill_date DESC, b.created_at DESC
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
        COUNT(*)                                              AS total_bills,
        COALESCE(SUM(total), 0)                              AS total_revenue,
        COALESCE(SUM(paid_amount), 0)                        AS total_collected,
        COALESCE(SUM(total - paid_amount) FILTER (WHERE status != 'cancelled'), 0) AS outstanding,
        COUNT(*) FILTER (WHERE status = 'pending')           AS pending_count,
        COUNT(*) FILTER (WHERE status = 'paid')              AS paid_count,
        COUNT(*) FILTER (WHERE status = 'partial')           AS partial_count,
        COUNT(*) FILTER (WHERE bill_date = CURRENT_DATE)     AS today_bills,
        COALESCE(SUM(total) FILTER (WHERE bill_date = CURRENT_DATE), 0) AS today_revenue
      FROM bills
    `);
    res.json({ success: true, data: summary.rows[0] });
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { patient_id, items = [], discount = 0, payment_method, notes } = req.body;
    if (!patient_id || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'patient_id and at least one item are required.' });
    }

    const lastBill = await query(`SELECT bill_number FROM bills ORDER BY created_at DESC LIMIT 1`);
    let billNo = 'BILL00001';
    if (lastBill.rows.length > 0) {
      const num = parseInt(lastBill.rows[0].bill_number.replace('BILL', '')) + 1;
      billNo = 'BILL' + String(num).padStart(5, '0');
    }

    const subtotal = items.reduce((s, i) => s + parseFloat(i.total || 0), 0);
    const tax      = parseFloat((subtotal * 0.05).toFixed(2));
    const total    = parseFloat((subtotal + tax - parseFloat(discount)).toFixed(2));

    const result = await query(`
      INSERT INTO bills (patient_id, bill_number, items, subtotal, tax, discount, total, payment_method, notes)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *
    `, [patient_id, billNo, JSON.stringify(items), subtotal, tax, discount, total, payment_method || null, notes || null]);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.markPaid = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { paid_amount, payment_method } = req.body;

    const bill = await query(`SELECT * FROM bills WHERE id = $1`, [id]);
    if (!bill.rows.length) return res.status(404).json({ success: false, message: 'Bill not found.' });

    const b = bill.rows[0];
    const newPaid = parseFloat(paid_amount || b.total);
    const status  = newPaid >= b.total ? 'paid' : 'partial';

    const result = await query(`
      UPDATE bills SET paid_amount = $1, status = $2, payment_method = COALESCE($3, payment_method), updated_at = NOW()
      WHERE id = $4 RETURNING *
    `, [newPaid, status, payment_method || null, id]);

    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};
