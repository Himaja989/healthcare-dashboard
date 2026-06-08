-- ============================================================
-- V2 Migration: Doctor Schedules + Hospital Admissions
-- Run AFTER migrate_doctors.sql
-- psql -d healthcare_dashboard -f src/db/migrate_v2.sql
-- ============================================================

-- 1. Add leave columns to doctors (safe if already present)
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS leave_start_date DATE;
ALTER TABLE doctors ADD COLUMN IF NOT EXISTS leave_reason TEXT;

-- Set Dr. Brown's leave
UPDATE doctors
SET leave_start_date = '2026-06-01',
    leave_reason = 'Medical leave - personal'
WHERE short_name = 'Dr. Brown';

-- 2. Doctor working-day schedules
CREATE TABLE IF NOT EXISTS doctor_schedules (
  id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  doctor_id    UUID NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  day_of_week  INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  -- 0 = Sunday, 1 = Monday, 2 = Tuesday, 3 = Wednesday,
  -- 4 = Thursday, 5 = Friday, 6 = Saturday
  is_working   BOOLEAN DEFAULT TRUE,
  UNIQUE(doctor_id, day_of_week)
);

-- 3. Hospital admissions table (inpatient stays, separate from patients.admitted_at)
CREATE TABLE IF NOT EXISTS hospital_admissions (
  id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id       UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id        UUID REFERENCES doctors(id),
  department_id    UUID REFERENCES departments(id),
  admitted_at      TIMESTAMPTZ NOT NULL,
  discharged_at    TIMESTAMPTZ,
  room_number      VARCHAR(20),
  admission_reason TEXT,
  discharge_status VARCHAR(50) DEFAULT 'active'
    CHECK (discharge_status IN ('active','recovered','transferred','deceased','against_advice')),
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admissions_patient   ON hospital_admissions(patient_id);
CREATE INDEX IF NOT EXISTS idx_admissions_doctor    ON hospital_admissions(doctor_id);
CREATE INDEX IF NOT EXISTS idx_admissions_admitted  ON hospital_admissions(admitted_at);
CREATE INDEX IF NOT EXISTS idx_admissions_discharged ON hospital_admissions(discharged_at);

-- 4. Seed doctor schedules
-- Each doctor gets 7 rows (one per day_of_week).
-- Active working days depend on specialization.
DO $$
DECLARE
  doc         RECORD;
  d           INTEGER;
  working_days INTEGER[];
BEGIN
  FOR doc IN
    SELECT id, specialization FROM doctors
  LOOP
    CASE doc.specialization
      WHEN 'Emergency Medicine'  THEN working_days := ARRAY[1,2,3,5,6];   -- Mon Tue Wed Fri Sat
      WHEN 'Pediatrics'          THEN working_days := ARRAY[1,2,3,4,5,6]; -- Mon–Sat
      WHEN 'Oncology'            THEN working_days := ARRAY[2,3,4,5,6];   -- Tue–Sat
      WHEN 'Intensive Care'      THEN working_days := ARRAY[1,2,4,5,6];   -- Mon Tue Thu Fri Sat
      WHEN 'Cardiology'          THEN working_days := ARRAY[1,2,3,4,5];   -- Mon–Fri
      WHEN 'Orthopedic Surgery'  THEN working_days := ARRAY[1,2,3,4,5];
      WHEN 'Neurology'           THEN working_days := ARRAY[1,3,4,5];     -- Mon Wed Thu Fri
      WHEN 'General Surgery'     THEN working_days := ARRAY[1,2,3,4,5];
      ELSE                            working_days := ARRAY[1,2,3,4,5];
    END CASE;

    FOR d IN 0..6 LOOP
      INSERT INTO doctor_schedules (doctor_id, day_of_week, is_working)
      VALUES (doc.id, d, d = ANY(working_days))
      ON CONFLICT (doctor_id, day_of_week) DO NOTHING;
    END LOOP;
  END LOOP;
  RAISE NOTICE 'Doctor schedules seeded';
END $$;

-- 5. Ensure discharged patients already have discharged_at
UPDATE patients
SET discharged_at = admitted_at + INTERVAL '3 days' + (random() * INTERVAL '7 days')
WHERE status = 'discharged'
  AND admitted_at IS NOT NULL
  AND discharged_at IS NULL;
