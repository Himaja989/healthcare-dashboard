const { query } = require('../db');

exports.getFlowMetrics = async (req, res, next) => {
  try {
    const { date_from, date_to, department } = req.query;
    const from = date_from || new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];
    const to = date_to || new Date().toISOString().split('T')[0];
    const params = [from, to];
    let deptFilter = '';

    if (department) {
      params.push(department);
      deptFilter = `AND d.name ILIKE $${params.length}`;
    }

    const daily = await query(`
      SELECT m.metric_date::text AS date,
             SUM(m.total_admissions) AS admissions,
             SUM(m.total_discharges) AS discharges,
             SUM(m.total_visits) AS visits,
             ROUND(AVG(m.avg_wait_time_minutes)::numeric, 1) AS avg_wait,
             ROUND(AVG(m.occupancy_rate)::numeric, 1) AS occupancy,
             SUM(m.emergency_cases) AS emergencies
      FROM patient_flow_metrics m
      LEFT JOIN departments d ON m.department_id = d.id
      WHERE m.metric_date BETWEEN $1 AND $2 ${deptFilter}
      GROUP BY m.metric_date
      ORDER BY m.metric_date
    `, params);

    const deptBreakdown = await query(`
      SELECT d.name AS department,
             SUM(m.total_admissions) AS admissions,
             SUM(m.total_visits) AS visits,
             ROUND(AVG(m.avg_wait_time_minutes)::numeric, 1) AS avg_wait,
             ROUND(AVG(m.occupancy_rate)::numeric, 1) AS avg_occupancy
      FROM patient_flow_metrics m
      LEFT JOIN departments d ON m.department_id = d.id
      WHERE m.metric_date BETWEEN $1 AND $2 ${deptFilter}
      GROUP BY d.name
      ORDER BY admissions DESC
    `, params);

    const totals = await query(`
      SELECT SUM(total_admissions) AS total_admissions,
             SUM(total_discharges) AS total_discharges,
             SUM(total_visits) AS total_visits,
             ROUND(AVG(avg_wait_time_minutes)::numeric, 1) AS avg_wait,
             ROUND(AVG(occupancy_rate)::numeric, 1) AS avg_occupancy,
             SUM(emergency_cases) AS total_emergencies
      FROM patient_flow_metrics
      WHERE metric_date BETWEEN $1 AND $2
    `, [from, to]);

    res.json({
      success: true,
      data: {
        period: { from, to },
        summary: totals.rows[0],
        daily: daily.rows,
        byDepartment: deptBreakdown.rows
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.getDashboardKPIs = async (req, res, next) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];

    const [patients, appointments, resources, flow] = await Promise.all([
      query(`
        SELECT
          COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status = 'active') AS active,
          COUNT(*) FILTER (WHERE status = 'critical') AS critical,
          COUNT(*) FILTER (WHERE admitted_at::date = $1) AS new_today
        FROM patients
      `, [today]),
      query(`
        SELECT
          COUNT(*) FILTER (WHERE appointment_date = $1) AS today_total,
          COUNT(*) FILTER (WHERE appointment_date = $1 AND status = 'completed') AS today_completed,
          ROUND(AVG(wait_time_minutes) FILTER (WHERE appointment_date = $1)::numeric, 1) AS today_avg_wait,
          COUNT(*) FILTER (WHERE appointment_date BETWEEN $2 AND $1) AS week_total
        FROM appointments
      `, [today, weekAgo]),
      query(`
        SELECT
          SUM(total_count) AS total_resources,
          SUM(available_count) AS available,
          ROUND(AVG(utilization_rate)::numeric, 1) AS avg_utilization
        FROM resources
      `),
      query(`
        SELECT
          SUM(total_admissions) AS admissions,
          ROUND(AVG(avg_wait_time_minutes)::numeric, 1) AS avg_wait,
          ROUND(AVG(occupancy_rate)::numeric, 1) AS occupancy
        FROM patient_flow_metrics
        WHERE metric_date = $1
      `, [today])
    ]);

    res.json({
      success: true,
      data: {
        patients: patients.rows[0],
        appointments: appointments.rows[0],
        resources: resources.rows[0],
        todayFlow: flow.rows[0]
      }
    });
  } catch (err) {
    next(err);
  }
};

exports.getDepartments = async (req, res, next) => {
  try {
    const result = await query(`
      SELECT d.*,
             COUNT(DISTINCT p.id) AS patient_count,
             COUNT(DISTINCT a.id) FILTER (WHERE a.appointment_date = CURRENT_DATE) AS today_appointments
      FROM departments d
      LEFT JOIN patients p ON p.department_id = d.id AND p.status != 'discharged'
      LEFT JOIN appointments a ON a.department_id = d.id
      GROUP BY d.id
      ORDER BY d.name
    `);
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
};
