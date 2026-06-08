-- ============================================================
-- Doctors Migration
-- Run: psql -d healthcare_dashboard -f src/db/migrate_doctors.sql
-- ============================================================

-- 1. Create doctors table
CREATE TABLE IF NOT EXISTS doctors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL UNIQUE,
  short_name VARCHAR(50) UNIQUE,        -- matches doctor_name in appointments
  specialization VARCHAR(100) NOT NULL,
  department_id UUID REFERENCES departments(id),
  email VARCHAR(150) UNIQUE,
  phone VARCHAR(20),
  experience_years INTEGER DEFAULT 0,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'on-leave', 'inactive')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Add doctor_id FK to appointments (nullable, backwards compatible)
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS doctor_id UUID REFERENCES doctors(id);

-- 3. Seed doctors (matching department heads + appointment doctor_names)
INSERT INTO doctors (name, short_name, specialization, department_id, email, phone, experience_years, status)
VALUES
  ('Dr. Sarah Chen',    'Dr. Chen',    'Emergency Medicine',   (SELECT id FROM departments WHERE name='Emergency'),        'sarah.chen@hospital.com',    '555-0101', 15, 'active'),
  ('Dr. Michael Torres','Dr. Torres',  'Cardiology',           (SELECT id FROM departments WHERE name='Cardiology'),       'michael.torres@hospital.com','555-0102', 18, 'active'),
  ('Dr. Emma Wilson',   'Dr. Wilson',  'Orthopedic Surgery',   (SELECT id FROM departments WHERE name='Orthopedics'),      'emma.wilson@hospital.com',   '555-0103', 12, 'active'),
  ('Dr. James Patel',   'Dr. Patel',   'Neurology',            (SELECT id FROM departments WHERE name='Neurology'),        'james.patel@hospital.com',   '555-0104', 20, 'active'),
  ('Dr. Lisa Nguyen',   'Dr. Nguyen',  'Pediatrics',           (SELECT id FROM departments WHERE name='Pediatrics'),       'lisa.nguyen@hospital.com',   '555-0105', 10, 'active'),
  ('Dr. Robert Kim',    'Dr. Kim',     'Oncology',             (SELECT id FROM departments WHERE name='Oncology'),         'robert.kim@hospital.com',    '555-0106', 22, 'active'),
  ('Dr. Maria Santos',  'Dr. Santos',  'General Surgery',      (SELECT id FROM departments WHERE name='General Surgery'),  'maria.santos@hospital.com',  '555-0107', 14, 'active'),
  ('Dr. David Brown',   'Dr. Brown',   'Intensive Care',       (SELECT id FROM departments WHERE name='ICU'),              'david.brown@hospital.com',   '555-0108', 16, 'on-leave')
ON CONFLICT (name) DO NOTHING;

-- 4. Link existing appointments to doctor_id by matching short_name → doctor_name
UPDATE appointments a
SET doctor_id = d.id
FROM doctors d
WHERE a.doctor_name = d.short_name
  AND a.doctor_id IS NULL;

-- 5. Ensure discharged patients have discharged_at set
UPDATE patients
SET discharged_at = admitted_at + INTERVAL '3 days' + (random() * INTERVAL '7 days')
WHERE status = 'discharged'
  AND discharged_at IS NULL;
