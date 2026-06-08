const { query } = require('../db');

// ── Drugs ─────────────────────────────────────────────────────
exports.getDrugs = async (req, res, next) => {
  try {
    const { category, low_stock, search } = req.query;
    const conditions = [];
    const params = [];

    if (category)  { params.push(category);    conditions.push(`category = $${params.length}`); }
    if (low_stock === 'true') conditions.push(`stock_quantity <= reorder_level`);
    if (search)    { params.push(`%${search}%`); conditions.push(`(name ILIKE $${params.length} OR generic_name ILIKE $${params.length})`); }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const result = await query(`SELECT * FROM drugs ${where} ORDER BY name`, params);
    res.json({ success: true, data: result.rows });
  } catch (err) { next(err); }
};

exports.getDrugStats = async (req, res, next) => {
  try {
    const stats = await query(`
      SELECT
        COUNT(*)                                             AS total_drugs,
        COUNT(*) FILTER (WHERE stock_quantity <= reorder_level) AS low_stock_count,
        COUNT(*) FILTER (WHERE stock_quantity = 0)           AS out_of_stock,
        COUNT(*) FILTER (WHERE expiry_date <= CURRENT_DATE + 30) AS expiring_soon,
        COALESCE(SUM(stock_quantity * price_per_unit), 0)    AS inventory_value
      FROM drugs
    `);
    res.json({ success: true, data: stats.rows[0] });
  } catch (err) { next(err); }
};

exports.updateStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { quantity, action = 'add' } = req.body; // action: add | subtract | set

    const expr = action === 'add'      ? `stock_quantity + $1`
               : action === 'subtract' ? `GREATEST(0, stock_quantity - $1)`
               :                         `$1`;

    const result = await query(
      `UPDATE drugs SET stock_quantity = ${expr} WHERE id = $2 RETURNING *`,
      [quantity, id]
    );
    if (!result.rows.length) return res.status(404).json({ success: false, message: 'Drug not found.' });
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

// ── Prescriptions ─────────────────────────────────────────────
exports.getPrescriptions = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const conditions = [];
    const params = [];

    if (status) { params.push(status); conditions.push(`pr.status = $${params.length}`); }

    const where  = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;
    const count  = await query(`SELECT COUNT(*) FROM prescriptions pr ${where}`, params);
    params.push(limit, offset);

    const result = await query(`
      SELECT pr.id, pr.prescribed_at, pr.status, pr.items, pr.notes,
             p.first_name || ' ' || p.last_name AS patient_name, p.mrn,
             doc.name AS doctor_name
      FROM prescriptions pr
      LEFT JOIN patients p   ON pr.patient_id = p.id
      LEFT JOIN doctors  doc ON pr.doctor_id  = doc.id
      ${where}
      ORDER BY pr.prescribed_at DESC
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

exports.createPrescription = async (req, res, next) => {
  try {
    const { patient_id, doctor_id, items = [], notes } = req.body;
    if (!patient_id || items.length === 0) {
      return res.status(400).json({ success: false, message: 'patient_id and items are required.' });
    }
    const result = await query(`
      INSERT INTO prescriptions (patient_id, doctor_id, items, notes)
      VALUES ($1,$2,$3,$4) RETURNING *
    `, [patient_id, doctor_id || null, JSON.stringify(items), notes || null]);
    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};

exports.dispensePrescription = async (req, res, next) => {
  try {
    const { id } = req.params;
    const presc = await query(`SELECT * FROM prescriptions WHERE id = $1`, [id]);
    if (!presc.rows.length) return res.status(404).json({ success: false, message: 'Prescription not found.' });
    if (presc.rows[0].status === 'dispensed') {
      return res.status(400).json({ success: false, message: 'Already dispensed.' });
    }

    // Deduct stock for each item
    const items = presc.rows[0].items;
    for (const item of items) {
      if (item.drug_id && item.quantity) {
        await query(
          `UPDATE drugs SET stock_quantity = GREATEST(0, stock_quantity - $1) WHERE id = $2`,
          [item.quantity, item.drug_id]
        );
      }
    }

    const result = await query(
      `UPDATE prescriptions SET status = 'dispensed' WHERE id = $1 RETURNING *`, [id]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (err) { next(err); }
};
