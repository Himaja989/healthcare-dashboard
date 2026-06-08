require('dotenv').config();
const { pool } = require('./index');
const bcrypt = require('bcryptjs');

const seed = async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    console.log('🌱 Seeding database...');

    // Departments
    const depts = await client.query(`
      INSERT INTO departments (name, code, location, head_doctor, capacity) VALUES
        ('Emergency', 'ER', 'Ground Floor, Wing A', 'Dr. Sarah Chen', 80),
        ('Cardiology', 'CARD', 'Floor 3, Wing B', 'Dr. Michael Torres', 60),
        ('Orthopedics', 'ORTH', 'Floor 2, Wing C', 'Dr. Emma Wilson', 50),
        ('Neurology', 'NEURO', 'Floor 4, Wing A', 'Dr. James Patel', 45),
        ('Pediatrics', 'PED', 'Floor 1, Wing D', 'Dr. Lisa Nguyen', 70),
        ('Oncology', 'ONC', 'Floor 5, Wing B', 'Dr. Robert Kim', 55),
        ('General Surgery', 'GEN-SURG', 'Floor 2, Wing B', 'Dr. Maria Santos', 65),
        ('ICU', 'ICU', 'Ground Floor, Wing B', 'Dr. David Brown', 30)
      ON CONFLICT DO NOTHING
      RETURNING id, name
    `);
    console.log(`  ✓ ${depts.rowCount} departments seeded`);

    // Admin user
    const hashedPassword = await bcrypt.hash('Admin@1234', 12);
    await client.query(`
      INSERT INTO users (name, email, password, role, department) VALUES
        ('Admin User', 'admin@hospital.com', $1, 'admin', 'Administration'),
        ('Dr. Sarah Chen', 'sarah.chen@hospital.com', $1, 'manager', 'Emergency'),
        ('Staff Member', 'staff@hospital.com', $1, 'staff', 'General Surgery')
      ON CONFLICT (email) DO NOTHING
    `, [hashedPassword]);
    console.log('  ✓ Users seeded (admin@hospital.com / Admin@1234)');

    // Get dept IDs
    const deptRows = await client.query('SELECT id, name FROM departments');
    const deptMap = {};
    deptRows.rows.forEach(r => { deptMap[r.name] = r.id; });

    // Patient seed
    const firstNames = ['James', 'Emma', 'Liam', 'Olivia', 'Noah', 'Ava', 'William', 'Sophia', 'Benjamin', 'Isabella',
      'Elijah', 'Mia', 'Lucas', 'Charlotte', 'Mason', 'Amelia', 'Logan', 'Harper', 'Ethan', 'Evelyn',
      'Aiden', 'Abigail', 'Jackson', 'Emily', 'Sebastian', 'Elizabeth', 'Mateo', 'Mila', 'Jack', 'Ella'];
    const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Martinez', 'Hernandez',
      'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin', 'Lee'];
    const statuses = ['active', 'stable', 'critical', 'discharged'];
    const deptNames = Object.keys(deptMap);

    for (let i = 1; i <= 80; i++) {
      const fn = firstNames[i % firstNames.length];
      const ln = lastNames[i % lastNames.length];
      const dob = new Date(1950 + (i * 7 % 60), i % 12, (i * 3 % 28) + 1);
      const status = statuses[i % statuses.length];
      const deptName = deptNames[i % deptNames.length];
      await client.query(`
        INSERT INTO patients (mrn, first_name, last_name, date_of_birth, gender, status, department_id, admitted_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        ON CONFLICT (mrn) DO NOTHING
      `, [
        `MRN${String(i).padStart(5, '0')}`,
        fn, ln,
        dob.toISOString().split('T')[0],
        i % 2 === 0 ? 'Male' : 'Female',
        status,
        deptMap[deptName],
        new Date(Date.now() - i * 24 * 3600 * 1000).toISOString()
      ]);
    }
    console.log('  ✓ 80 patients seeded');

    // Resources
    const resourceTypes = [
      { type: 'bed', name: 'Hospital Beds', total: 80, available: 23 },
      { type: 'equipment', name: 'Ventilators', total: 30, available: 12 },
      { type: 'equipment', name: 'MRI Machines', total: 5, available: 2 },
      { type: 'equipment', name: 'CT Scanners', total: 8, available: 3 },
      { type: 'staff', name: 'Nurses on Duty', total: 120, available: 45 },
      { type: 'staff', name: 'Attending Physicians', total: 60, available: 18 },
      { type: 'room', name: 'Operating Rooms', total: 12, available: 4 },
      { type: 'room', name: 'ICU Rooms', total: 30, available: 8 }
    ];

    for (const r of resourceTypes) {
      const util = ((r.total - r.available) / r.total * 100).toFixed(2);
      await client.query(`
        INSERT INTO resources (resource_type, name, total_count, available_count, utilization_rate)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING
      `, [r.type, r.name, r.total, r.available, util]);
    }
    console.log('  ✓ Resources seeded');

    // Patient flow metrics — last 30 days
    const deptIds = Object.values(deptMap);
    for (let d = 29; d >= 0; d--) {
      const date = new Date(Date.now() - d * 24 * 3600 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      for (const deptId of deptIds) {
        const admissions = Math.floor(Math.random() * 20) + 5;
        const discharges = Math.floor(Math.random() * 18) + 3;
        const visits = admissions + Math.floor(Math.random() * 40) + 10;
        const waitTime = (Math.random() * 45 + 10).toFixed(2);
        const los = (Math.random() * 4 + 1).toFixed(2);
        const occ = (Math.random() * 40 + 50).toFixed(2);
        const emergency = Math.floor(Math.random() * 8) + 1;
        await client.query(`
          INSERT INTO patient_flow_metrics
            (metric_date, department_id, total_admissions, total_discharges, total_visits,
             avg_wait_time_minutes, avg_length_of_stay_days, occupancy_rate, emergency_cases)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
          ON CONFLICT (metric_date, department_id) DO NOTHING
        `, [dateStr, deptId, admissions, discharges, visits, waitTime, los, occ, emergency]);
      }
    }
    console.log('  ✓ 30 days of patient flow metrics seeded');

    // Appointments — last 14 days + next 7
    const doctors = ['Dr. Chen', 'Dr. Torres', 'Dr. Wilson', 'Dr. Patel', 'Dr. Nguyen', 'Dr. Kim', 'Dr. Santos'];
    const visitTypes = ['consultation', 'follow-up', 'emergency', 'procedure', 'checkup'];
    const apptStatuses = ['scheduled', 'completed', 'cancelled', 'no-show'];
    const patientRows = await client.query('SELECT id FROM patients LIMIT 80');
    const patientIds = patientRows.rows.map(r => r.id);

    for (let d = -14; d <= 7; d++) {
      const date = new Date(Date.now() + d * 24 * 3600 * 1000);
      const dateStr = date.toISOString().split('T')[0];
      const count = Math.floor(Math.random() * 15) + 8;
      for (let i = 0; i < count; i++) {
        const hour = 8 + Math.floor(Math.random() * 10);
        const min = [0, 15, 30, 45][Math.floor(Math.random() * 4)];
        const status = d < 0 ? apptStatuses[Math.floor(Math.random() * apptStatuses.length)] : 'scheduled';
        const pid = patientIds[Math.floor(Math.random() * patientIds.length)];
        const deptId = deptIds[Math.floor(Math.random() * deptIds.length)];
        const wait = d < 0 ? Math.floor(Math.random() * 45) : 0;
        await client.query(`
          INSERT INTO appointments
            (patient_id, department_id, doctor_name, appointment_date, appointment_time,
             duration_minutes, status, visit_type, wait_time_minutes)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        `, [
          pid, deptId,
          doctors[Math.floor(Math.random() * doctors.length)],
          dateStr,
          `${String(hour).padStart(2,'0')}:${String(min).padStart(2,'0')}:00`,
          [15,30,45,60][Math.floor(Math.random()*4)],
          status,
          visitTypes[Math.floor(Math.random() * visitTypes.length)],
          wait
        ]);
      }
    }
    console.log('  ✓ Appointments seeded (21 days)');

    await client.query('COMMIT');
    console.log('\n✅ Database seeded successfully!');
    console.log('   Login: admin@hospital.com / Admin@1234');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('❌ Seed failed:', err.message);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
};

seed().catch(console.error);
