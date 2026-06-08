const { query } = require('../db');

exports.getAll = async (req, res, next) => {
  try {
    const { type } = req.query;
    const params = [];
    let where = '';
    if (type) {
      params.push(type);
      where = `WHERE r.resource_type = $1`;
    }

    const result = await query(`
      SELECT r.*, d.name AS department
      FROM resources r
      LEFT JOIN departments d ON r.department_id = d.id
      ${where}
      ORDER BY r.resource_type, r.name
    `, params);

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
};

exports.getSummary = async (req, res, next) => {
  try {
    const summary = await query(`
      SELECT
        resource_type,
        SUM(total_count) AS total,
        SUM(available_count) AS available,
        SUM(total_count - available_count) AS in_use,
        ROUND(AVG(utilization_rate)::numeric, 1) AS avg_utilization
      FROM resources
      GROUP BY resource_type
      ORDER BY resource_type
    `);

    const byDept = await query(`
      SELECT d.name AS department,
             SUM(r.total_count) AS total_resources,
             ROUND(AVG(r.utilization_rate)::numeric, 1) AS avg_utilization
      FROM resources r
      LEFT JOIN departments d ON r.department_id = d.id
      WHERE d.name IS NOT NULL
      GROUP BY d.name
      ORDER BY avg_utilization DESC
    `);

    const topUsed = await query(`
      SELECT name, resource_type, total_count, available_count, utilization_rate, status
      FROM resources
      ORDER BY utilization_rate DESC
      LIMIT 5
    `);

    res.json({
      success: true,
      data: { byType: summary.rows, byDepartment: byDept.rows, topUtilized: topUsed.rows }
    });
  } catch (err) {
    next(err);
  }
};
