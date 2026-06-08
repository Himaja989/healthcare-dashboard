-- ============================================================
-- Full Reseed v2 – Appointments + Hospital Admissions
-- Run AFTER migrate_v2.sql
-- psql -d healthcare_dashboard -f src/db/reseed_appointments.sql
-- ============================================================

-- ── Step 1: Clear transactional data ────────────────────────
DELETE FROM hospital_admissions;
DELETE FROM appointments;

-- Reset all patients to outpatient baseline
UPDATE patients
SET admitted_at    = NULL,
    discharged_at  = NULL,
    status         = 'stable';

-- ── Step 2: Create realistic inpatient stays ─────────────────
-- ~25 patients become inpatients; rest remain outpatients
DO $$
DECLARE
  pat_ids  UUID[];
  doc_ids  UUID[];
  dept_ids UUID[];
  pat_id   UUID;
  doc_id   UUID;
  dept_id  UUID;
  admit_ts TIMESTAMPTZ;
  disch_ts TIMESTAMPTZ;
  los      INTEGER;
  i        INTEGER;
  rooms    VARCHAR[] := ARRAY[
    '101A','102B','103C','104A','201A','202B','203C','204D',
    '301A','302B','303C','304D','401A','402B','403C','404D',
    'ICU-1','ICU-2','ICU-3','ICU-4','ICU-5',
    'SURG-1','SURG-2','SURG-3','SURG-4'
  ];
  reasons  VARCHAR[] := ARRAY[
    'Post-surgical recovery','Cardiac monitoring','Severe pneumonia',
    'Hip replacement surgery','Neurological evaluation','Chemotherapy cycle',
    'Trauma care','Acute kidney injury','Sepsis treatment','Stroke recovery',
    'Appendectomy recovery','Fractured femur repair','Bowel obstruction',
    'COPD exacerbation','Diabetic ketoacidosis','Pulmonary embolism',
    'Heart failure management','Spinal cord injury','Liver disease',
    'Pre-op observation','Severe dehydration','Hypertensive crisis',
    'Postpartum care','Burn wound treatment','Renal failure'
  ];
  inpat_statuses   VARCHAR[] := ARRAY['active','active','stable','stable','critical','stable'];
  -- for patients.status column (allows: active/stable/critical/discharged)
  pat_disch_statuses VARCHAR[] := ARRAY['discharged','discharged','discharged','stable','discharged'];
  -- for hospital_admissions.discharge_status column (allows: active/recovered/transferred/deceased/against_advice)
  ha_disch_statuses  VARCHAR[] := ARRAY['recovered','recovered','recovered','transferred','recovered'];
BEGIN
  SELECT ARRAY_AGG(id ORDER BY created_at) INTO pat_ids  FROM patients;
  SELECT ARRAY_AGG(id)                     INTO doc_ids  FROM doctors WHERE status = 'active';
  SELECT ARRAY_AGG(id)                     INTO dept_ids FROM departments;

  FOR i IN 1..25 LOOP
    pat_id  := pat_ids[i];
    doc_id  := doc_ids[1 + ((i - 1) % array_length(doc_ids,  1))];
    dept_id := dept_ids[1 + ((i - 1) % array_length(dept_ids, 1))];
    los     := 2 + ((i * 3) % 9);   -- 2–10 days

    -- Admit between 5 and 35 days ago
    admit_ts := NOW() - (((i * 3) % 30 + 5) || ' days')::INTERVAL
                      - (random() * INTERVAL '10 hours');

    IF i <= 18 THEN
      -- ── Discharged inpatient ──
      disch_ts := admit_ts + (los || ' days')::INTERVAL + (random() * INTERVAL '6 hours');

      UPDATE patients
      SET status        = pat_disch_statuses[1 + ((i-1) % array_length(pat_disch_statuses, 1))],
          admitted_at   = admit_ts,
          discharged_at = disch_ts,
          department_id = dept_id
      WHERE id = pat_id;

      INSERT INTO hospital_admissions
        (patient_id, doctor_id, department_id, admitted_at, discharged_at,
         room_number, admission_reason, discharge_status)
      VALUES
        (pat_id, doc_id, dept_id, admit_ts, disch_ts,
         rooms[i],
         reasons[i],
         ha_disch_statuses[1 + ((i-1) % array_length(ha_disch_statuses, 1))]);

    ELSE
      -- ── Currently admitted inpatient ──
      UPDATE patients
      SET status        = inpat_statuses[1 + ((i-1) % array_length(inpat_statuses, 1))],
          admitted_at   = admit_ts,
          discharged_at = NULL,
          department_id = dept_id
      WHERE id = pat_id;

      INSERT INTO hospital_admissions
        (patient_id, doctor_id, department_id, admitted_at, discharged_at,
         room_number, admission_reason, discharge_status)
      VALUES
        (pat_id, doc_id, dept_id, admit_ts, NULL,
         rooms[i],
         reasons[i],
         'active');
    END IF;
  END LOOP;

  -- Mark a handful of the remaining outpatients as 'discharged'
  UPDATE patients
  SET status = 'discharged'
  WHERE admitted_at IS NULL
    AND id IN (
      SELECT id FROM patients WHERE admitted_at IS NULL ORDER BY created_at LIMIT 15
    );

  RAISE NOTICE '25 hospital admissions created (18 discharged, 7 currently admitted)';
END $$;

-- ── Step 3: Generate appointments (90 days past + 7 days future) ──────────────
DO $$
DECLARE
  d               INTEGER;
  appt_date       DATE;
  day_of_week_val INTEGER;
  doc             RECORD;
  is_working_val  BOOLEAN;
  patient_ids     UUID[];
  num_appts       INTEGER;
  i               INTEGER;
  hour_val        INTEGER;
  min_val         INTEGER;
  status_val      VARCHAR(20);
  visit_val       VARCHAR(30);
  wait_val        INTEGER;
  pat_idx         INTEGER;
  current_hour    INTEGER;

  -- Visit type pool (weighted toward common types)
  vtypes VARCHAR[] := ARRAY[
    'consultation','consultation','consultation',
    'follow-up','follow-up',
    'checkup','checkup',
    'procedure',
    'emergency'
  ];
BEGIN
  SELECT ARRAY_AGG(id) INTO patient_ids FROM patients;
  current_hour := EXTRACT(HOUR FROM NOW())::INTEGER;

  FOR d IN -90..7 LOOP
    appt_date       := CURRENT_DATE + d;
    day_of_week_val := EXTRACT(DOW FROM appt_date)::INTEGER; -- 0=Sun … 6=Sat

    FOR doc IN
      SELECT
        dr.id,
        dr.short_name,
        dr.status,
        dr.leave_start_date,
        dept.name  AS dept_name,
        dept.id    AS dept_id
      FROM doctors dr
      JOIN departments dept ON dr.department_id = dept.id
    LOOP
      -- Skip if on leave on this specific date
      IF doc.status = 'on-leave'
         AND doc.leave_start_date IS NOT NULL
         AND appt_date >= doc.leave_start_date THEN
        CONTINUE;
      END IF;

      -- Skip if this doctor doesn't work on this day of week
      SELECT ds.is_working INTO is_working_val
      FROM doctor_schedules ds
      WHERE ds.doctor_id = doc.id AND ds.day_of_week = day_of_week_val;

      IF NOT FOUND OR NOT COALESCE(is_working_val, FALSE) THEN
        CONTINUE;
      END IF;

      -- Department-specific daily appointment volume
      num_appts :=
        CASE doc.dept_name
          WHEN 'Emergency'       THEN 12 + floor(random() * 9)::INTEGER
          WHEN 'Cardiology'      THEN  8 + floor(random() * 7)::INTEGER
          WHEN 'Orthopedics'     THEN  7 + floor(random() * 7)::INTEGER
          WHEN 'Neurology'       THEN  6 + floor(random() * 7)::INTEGER
          WHEN 'Pediatrics'      THEN 10 + floor(random() * 9)::INTEGER
          WHEN 'Oncology'        THEN  5 + floor(random() * 6)::INTEGER
          WHEN 'General Surgery' THEN  4 + floor(random() * 5)::INTEGER
          WHEN 'ICU'             THEN  4 + floor(random() * 6)::INTEGER
          ELSE                        6 + floor(random() * 6)::INTEGER
        END;

      FOR i IN 1..num_appts LOOP
        hour_val := 8  + floor(random() * 10)::INTEGER; -- 08:00–17:45
        min_val  := (ARRAY[0,15,30,45])[1 + floor(random()*4)::INTEGER];
        pat_idx  := LEAST(
          1 + floor(random() * array_length(patient_ids,1))::INTEGER,
          array_length(patient_ids,1)
        );
        visit_val := vtypes[1 + floor(random() * array_length(vtypes,1))::INTEGER];

        IF d < 0 THEN
          -- Past day: mostly completed
          status_val := (ARRAY[
            'completed','completed','completed','completed','completed',
            'cancelled','no-show'
          ])[1 + floor(random()*7)::INTEGER];
          wait_val := CASE WHEN status_val = 'completed'
                          THEN 5 + floor(random() * 50)::INTEGER
                          ELSE 0 END;

        ELSIF d = 0 THEN
          -- Today: completed if appointment hour already passed
          IF hour_val < current_hour THEN
            status_val := (ARRAY['completed','completed','cancelled'])[1 + floor(random()*3)::INTEGER];
            wait_val   := CASE WHEN status_val = 'completed'
                               THEN 5 + floor(random() * 40)::INTEGER
                               ELSE 0 END;
          ELSE
            status_val := 'scheduled';
            wait_val   := 0;
          END IF;

        ELSE
          -- Future: all scheduled, no wait time yet
          status_val := 'scheduled';
          wait_val   := 0;
        END IF;

        INSERT INTO appointments
          (patient_id, department_id, doctor_name, doctor_id,
           appointment_date, appointment_time, duration_minutes,
           status, visit_type, wait_time_minutes)
        VALUES (
          patient_ids[pat_idx],
          doc.dept_id,
          doc.short_name,
          doc.id,
          appt_date,
          (lpad(hour_val::text,2,'0') || ':' || lpad(min_val::text,2,'0') || ':00')::TIME,
          (ARRAY[15,30,45,60])[1 + floor(random()*4)::INTEGER],
          status_val,
          visit_val,
          wait_val
        );
      END LOOP;
    END LOOP;
  END LOOP;

  RAISE NOTICE 'Appointments reseeded: 90 past days + today + 7 future days, per-doctor schedules applied';
END $$;

-- ── Verification summary ──────────────────────────────────────
SELECT 'Appointments total'          AS metric, COUNT(*)::TEXT AS value FROM appointments
UNION ALL
SELECT 'Completed appointments',     COUNT(*)::TEXT FROM appointments WHERE status = 'completed'
UNION ALL
SELECT 'Hospital admissions total',  COUNT(*)::TEXT FROM hospital_admissions
UNION ALL
SELECT 'Currently admitted',         COUNT(*)::TEXT FROM patients WHERE admitted_at IS NOT NULL AND discharged_at IS NULL
UNION ALL
SELECT 'Inpatient discharged',       COUNT(*)::TEXT FROM patients WHERE admitted_at IS NOT NULL AND discharged_at IS NOT NULL
UNION ALL
SELECT 'Outpatient patients',        COUNT(*)::TEXT FROM patients WHERE admitted_at IS NULL;
