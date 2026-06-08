-- Fix seed data for bills, lab_orders, prescriptions, ot_schedules
-- Run: psql -d healthcare_dashboard -f src/db/reseed_v3.sql

-- Clear existing seeded rows so re-run is idempotent
DELETE FROM bills;
DELETE FROM lab_results;
DELETE FROM lab_orders;
DELETE FROM prescriptions;
DELETE FROM ot_schedules;
UPDATE icu_beds SET status = 'available', patient_id = NULL, admitted_at = NULL WHERE status = 'occupied';

-- ── Bills ────────────────────────────────────────────────────
DO $$
DECLARE
  pat     RECORD;
  bill_no TEXT;
  seq     INTEGER := 1;
  subtot  NUMERIC;
  tax_amt NUMERIC;
  tot     NUMERIC;
  paid    NUMERIC;
  stat    TEXT;
  items   JSONB;
  bill_dt DATE;
  svc_amt NUMERIC;
BEGIN
  FOR pat IN
    SELECT id FROM patients ORDER BY created_at LIMIT 40
  LOOP
    bill_no := 'BILL' || LPAD(seq::TEXT, 5, '0');
    seq := seq + 1;
    svc_amt := round((40 + random()*200)::numeric, 2);

    items := jsonb_build_array(
      jsonb_build_object('description','Consultation Fee',   'qty',1,'unit_price',150,      'total',150),
      jsonb_build_object('description','Nursing Charges',    'qty',1,'unit_price',80,        'total',80),
      jsonb_build_object('description','Medication Charges', 'qty',1,'unit_price',svc_amt,   'total',svc_amt)
    );

    subtot  := 150 + 80 + svc_amt;
    tax_amt := round(subtot * 0.05, 2);
    tot     := subtot + tax_amt;

    stat := CASE floor(random()*4)::int
      WHEN 0 THEN 'paid'
      WHEN 1 THEN 'paid'
      WHEN 2 THEN 'pending'
      ELSE        'partial'
    END;

    paid := CASE stat
      WHEN 'paid'    THEN tot
      WHEN 'partial' THEN round((tot * (0.3 + random()*0.4))::numeric, 2)
      ELSE 0
    END;

    bill_dt := CURRENT_DATE - floor(random()*60)::int;

    INSERT INTO bills (patient_id, bill_number, items, subtotal, tax, total, paid_amount, status, payment_method, bill_date)
    VALUES (
      pat.id, bill_no, items, subtot, tax_amt, tot, paid, stat,
      CASE floor(random()*3)::int WHEN 0 THEN 'Cash' WHEN 1 THEN 'Card' ELSE 'Insurance' END,
      bill_dt
    );
  END LOOP;
END $$;

-- ── Lab orders ───────────────────────────────────────────────
DO $$
DECLARE
  pat_id    UUID;
  doc_id    UUID;
  order_id  UUID;
  cat_id    UUID;
  order_dt  TIMESTAMPTZ;
  ord_stat  TEXT;
  prio      TEXT;
  test_names TEXT[] := ARRAY['CBC','Blood Glucose','Serum Creatinine','Urine Routine','LFT','Lipid Profile','ECG','Chest X-Ray'];
  test_vals  TEXT[] := ARRAY['Normal','98 mg/dL','1.0 mg/dL','Clear','Normal','See report','Normal sinus','Clear'];
  i         INTEGER;
BEGIN
  FOR pat_id IN SELECT id FROM patients ORDER BY random() LIMIT 35 LOOP
    SELECT id INTO doc_id FROM doctors ORDER BY random() LIMIT 1;
    order_dt := NOW() - (floor(random()*30)::int || ' days')::interval;
    ord_stat := CASE floor(random()*3)::int WHEN 0 THEN 'pending' WHEN 1 THEN 'processing' ELSE 'completed' END;
    prio     := CASE floor(random()*5)::int WHEN 0 THEN 'urgent' WHEN 1 THEN 'stat' ELSE 'normal' END;

    INSERT INTO lab_orders (patient_id, doctor_id, ordered_at, status, priority)
    VALUES (pat_id, doc_id, order_dt, ord_stat, prio)
    RETURNING id INTO order_id;

    IF ord_stat = 'completed' THEN
      FOR i IN 1..(2 + floor(random()*3)::int) LOOP
        SELECT id INTO cat_id FROM lab_test_catalog ORDER BY random() LIMIT 1;
        INSERT INTO lab_results (order_id, test_id, test_name, value, unit, normal_range, is_abnormal, reported_at)
        VALUES (
          order_id, cat_id,
          test_names[1 + (floor(random()*array_length(test_names,1)))::int],
          test_vals[ 1 + (floor(random()*array_length(test_vals,1)))::int],
          '', 'See report',
          (random() < 0.15),
          order_dt + interval '4 hours'
        );
      END LOOP;
    END IF;
  END LOOP;
END $$;

-- ── Prescriptions ─────────────────────────────────────────────
DO $$
DECLARE
  pat_id UUID;
  doc_id UUID;
  drg    RECORD;
  items  JSONB;
  stat   TEXT;
BEGIN
  FOR pat_id IN SELECT id FROM patients ORDER BY random() LIMIT 30 LOOP
    SELECT id INTO doc_id FROM doctors ORDER BY random() LIMIT 1;
    stat  := CASE floor(random()*3)::int WHEN 0 THEN 'pending' WHEN 1 THEN 'dispensed' ELSE 'pending' END;
    items := '[]'::jsonb;

    FOR drg IN SELECT id, name, unit FROM drugs ORDER BY random() LIMIT (1 + floor(random()*3)::int) LOOP
      items := items || jsonb_build_array(
        jsonb_build_object(
          'drug_id',   drg.id,
          'drug_name', drg.name,
          'dosage',    CASE floor(random()*3)::int WHEN 0 THEN '1 × Daily' WHEN 1 THEN '1 × Twice daily' ELSE '1 × Three times daily' END,
          'days',      (3 + floor(random()*7)::int),
          'quantity',  (10 + floor(random()*20)::int),
          'unit',      drg.unit
        )
      );
    END LOOP;

    INSERT INTO prescriptions (patient_id, doctor_id, status, items, prescribed_at)
    VALUES (pat_id, doc_id, stat, items, NOW() - (floor(random()*20)::int || ' days')::interval);
  END LOOP;
END $$;

-- ── OT Schedules ──────────────────────────────────────────────
DO $$
DECLARE
  pat_id   UUID;
  doc_id   UUID;
  room_id  UUID;
  procs    TEXT[] := ARRAY[
    'Appendectomy','Cholecystectomy','Hernia Repair','CABG','Knee Replacement',
    'Cataract Surgery','Tonsillectomy','Cesarean Section','Hip Replacement',
    'Laparoscopic Cholecystectomy','Spinal Fusion','Thyroidectomy','Colectomy'
  ];
  anest    TEXT[] := ARRAY['General','Spinal','Epidural','Local','Regional'];
  stat     TEXT;
  sched_dt DATE;
  i        INTEGER;
BEGIN
  FOR i IN 1..20 LOOP
    SELECT id INTO pat_id  FROM patients  ORDER BY random() LIMIT 1;
    SELECT id INTO doc_id  FROM doctors   ORDER BY random() LIMIT 1;
    SELECT id INTO room_id FROM ot_rooms  ORDER BY random() LIMIT 1;

    sched_dt := CURRENT_DATE + (floor(random()*14 - 5))::int;
    stat := CASE
      WHEN sched_dt < CURRENT_DATE THEN
        CASE floor(random()*3)::int WHEN 0 THEN 'completed' WHEN 1 THEN 'completed' ELSE 'cancelled' END
      WHEN sched_dt = CURRENT_DATE THEN
        CASE floor(random()*2)::int WHEN 0 THEN 'scheduled' ELSE 'in-progress' END
      ELSE 'scheduled'
    END;

    INSERT INTO ot_schedules
      (patient_id, doctor_id, room_id, procedure_name, scheduled_date, scheduled_time, duration_minutes, status, anesthesia_type)
    VALUES (
      pat_id, doc_id, room_id,
      procs[1 + floor(random()*array_length(procs,1))::int],
      sched_dt,
      TIME '07:00' + (floor(random()*10)::int || ' hours')::interval,
      60 + floor(random()*5)::int * 30,
      stat,
      anest[1 + floor(random()*array_length(anest,1))::int]
    );
  END LOOP;
END $$;

-- ── Assign ICU beds to critical patients ──────────────────────
DO $$
DECLARE
  pat RECORD;
  bed_id UUID;
BEGIN
  FOR pat IN
    SELECT id, admitted_at FROM patients
    WHERE status = 'critical' AND admitted_at IS NOT NULL AND discharged_at IS NULL
    ORDER BY random() LIMIT 4
  LOOP
    SELECT id INTO bed_id FROM icu_beds WHERE status = 'available' LIMIT 1;
    IF bed_id IS NOT NULL THEN
      UPDATE icu_beds
      SET status = 'occupied', patient_id = pat.id, admitted_at = pat.admitted_at, updated_at = NOW()
      WHERE id = bed_id;
    END IF;
  END LOOP;
END $$;

\echo '✅ Seed data fixed and loaded successfully'
