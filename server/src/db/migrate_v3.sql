-- ============================================================
-- MedOps Dashboard v3 Migration
-- Adds: Billing, Lab, Pharmacy, ICU, OT tables + seed data
-- Run: psql $DATABASE_URL -f migrate_v3.sql
-- ============================================================

-- ── BILLING ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS bills (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id     UUID REFERENCES patients(id) ON DELETE SET NULL,
  bill_number    VARCHAR(20) UNIQUE NOT NULL,
  items          JSONB NOT NULL DEFAULT '[]',
  subtotal       NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax            NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount       NUMERIC(10,2) NOT NULL DEFAULT 0,
  total          NUMERIC(10,2) NOT NULL DEFAULT 0,
  paid_amount    NUMERIC(10,2) NOT NULL DEFAULT 0,
  status         VARCHAR(20) NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending','paid','partial','cancelled')),
  payment_method VARCHAR(50),
  notes          TEXT,
  bill_date      DATE NOT NULL DEFAULT CURRENT_DATE,
  created_at     TIMESTAMPTZ DEFAULT NOW(),
  updated_at     TIMESTAMPTZ DEFAULT NOW()
);

-- ── LAB ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lab_test_catalog (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name             VARCHAR(100) NOT NULL,
  category         VARCHAR(50),
  normal_range     VARCHAR(100),
  unit             VARCHAR(30),
  price            NUMERIC(8,2) DEFAULT 0,
  turnaround_hours INTEGER DEFAULT 24
);

CREATE TABLE IF NOT EXISTS lab_orders (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    UUID REFERENCES patients(id) ON DELETE SET NULL,
  doctor_id     UUID REFERENCES doctors(id)  ON DELETE SET NULL,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  ordered_at    TIMESTAMPTZ DEFAULT NOW(),
  status        VARCHAR(20) DEFAULT 'pending'
                  CHECK (status IN ('pending','processing','completed','cancelled')),
  priority      VARCHAR(10) DEFAULT 'normal'
                  CHECK (priority IN ('normal','urgent','stat')),
  notes         TEXT
);

CREATE TABLE IF NOT EXISTS lab_results (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     UUID REFERENCES lab_orders(id) ON DELETE CASCADE,
  test_id      UUID REFERENCES lab_test_catalog(id) ON DELETE SET NULL,
  test_name    VARCHAR(100),
  value        VARCHAR(100),
  unit         VARCHAR(30),
  normal_range VARCHAR(100),
  is_abnormal  BOOLEAN DEFAULT FALSE,
  reported_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── PHARMACY ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS drugs (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name            VARCHAR(100) NOT NULL,
  generic_name    VARCHAR(100),
  category        VARCHAR(50),
  dosage_form     VARCHAR(50),
  strength        VARCHAR(50),
  unit            VARCHAR(30),
  stock_quantity  INTEGER DEFAULT 0,
  reorder_level   INTEGER DEFAULT 20,
  price_per_unit  NUMERIC(8,2) DEFAULT 0,
  expiry_date     DATE,
  manufacturer    VARCHAR(100),
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id    UUID REFERENCES patients(id) ON DELETE SET NULL,
  doctor_id     UUID REFERENCES doctors(id)  ON DELETE SET NULL,
  prescribed_at TIMESTAMPTZ DEFAULT NOW(),
  status        VARCHAR(20) DEFAULT 'pending'
                  CHECK (status IN ('pending','dispensed','partially_dispensed','cancelled')),
  items         JSONB NOT NULL DEFAULT '[]',
  notes         TEXT
);

-- ── ICU ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS icu_beds (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bed_number  VARCHAR(20) UNIQUE NOT NULL,
  ward        VARCHAR(50) DEFAULT 'ICU',
  status      VARCHAR(20) DEFAULT 'available'
                CHECK (status IN ('available','occupied','maintenance','reserved')),
  patient_id  UUID REFERENCES patients(id) ON DELETE SET NULL,
  admitted_at TIMESTAMPTZ,
  ventilator  BOOLEAN DEFAULT FALSE,
  monitor     BOOLEAN DEFAULT TRUE,
  notes       TEXT,
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ── OT ───────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ot_rooms (
  id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name   VARCHAR(50) UNIQUE NOT NULL,
  status VARCHAR(20) DEFAULT 'available'
           CHECK (status IN ('available','occupied','cleaning','maintenance'))
);

CREATE TABLE IF NOT EXISTS ot_schedules (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id       UUID REFERENCES patients(id) ON DELETE SET NULL,
  doctor_id        UUID REFERENCES doctors(id)  ON DELETE SET NULL,
  room_id          UUID REFERENCES ot_rooms(id) ON DELETE SET NULL,
  procedure_name   VARCHAR(200) NOT NULL,
  scheduled_date   DATE NOT NULL,
  scheduled_time   TIME NOT NULL,
  duration_minutes INTEGER DEFAULT 90,
  status           VARCHAR(20) DEFAULT 'scheduled'
                     CHECK (status IN ('scheduled','in-progress','completed','cancelled','postponed')),
  anesthesia_type  VARCHAR(50) DEFAULT 'General',
  notes            TEXT,
  created_at       TIMESTAMPTZ DEFAULT NOW()
);


-- ============================================================
-- SEED DATA
-- ============================================================

-- ── Lab test catalog ─────────────────────────────────────────
INSERT INTO lab_test_catalog (name, category, normal_range, unit, price, turnaround_hours) VALUES
  ('Complete Blood Count (CBC)',     'Hematology',   'See report',   '',       45.00, 4),
  ('Hemoglobin',                     'Hematology',   '12–17 g/dL',   'g/dL',   15.00, 4),
  ('Blood Glucose (Fasting)',        'Biochemistry', '70–100 mg/dL', 'mg/dL',  20.00, 2),
  ('HbA1c',                          'Biochemistry', '< 5.7%',       '%',      35.00, 4),
  ('Serum Creatinine',               'Biochemistry', '0.6–1.2 mg/dL','mg/dL',  25.00, 6),
  ('Urea / BUN',                     'Biochemistry', '7–20 mg/dL',   'mg/dL',  20.00, 6),
  ('Liver Function Test (LFT)',      'Biochemistry', 'See report',   '',       60.00, 8),
  ('Lipid Profile',                  'Biochemistry', 'See report',   '',       55.00, 8),
  ('Thyroid Stimulating Hormone',    'Endocrinology','0.4–4.0 mIU/L','mIU/L', 40.00, 12),
  ('Urine Routine',                  'Microbiology', 'See report',   '',       10.00, 2),
  ('Blood Culture',                  'Microbiology', 'No growth',    '',       80.00, 48),
  ('COVID-19 RT-PCR',                'Virology',     'Negative',     '',       30.00, 6),
  ('Chest X-Ray',                    'Radiology',    'Normal',       '',       50.00, 1),
  ('ECG',                            'Cardiology',   'Normal sinus', '',       25.00, 1),
  ('Echocardiogram',                 'Cardiology',   'Normal',       '',      150.00, 2)
ON CONFLICT DO NOTHING;

-- ── ICU Beds ─────────────────────────────────────────────────
INSERT INTO icu_beds (bed_number, ward, status, ventilator, monitor) VALUES
  ('ICU-01', 'ICU',   'available',   FALSE, TRUE),
  ('ICU-02', 'ICU',   'available',   FALSE, TRUE),
  ('ICU-03', 'ICU',   'maintenance', FALSE, TRUE),
  ('ICU-04', 'ICU',   'available',   TRUE,  TRUE),
  ('ICU-05', 'ICU',   'available',   FALSE, TRUE),
  ('ICU-06', 'ICU',   'available',   TRUE,  TRUE),
  ('ICU-07', 'ICU',   'available',   FALSE, TRUE),
  ('ICU-08', 'ICU',   'available',   FALSE, TRUE),
  ('NICU-01','NICU',  'available',   FALSE, TRUE),
  ('NICU-02','NICU',  'available',   TRUE,  TRUE),
  ('NICU-03','NICU',  'maintenance', FALSE, TRUE),
  ('NICU-04','NICU',  'available',   FALSE, TRUE),
  ('CCU-01', 'CCU',   'available',   FALSE, TRUE),
  ('CCU-02', 'CCU',   'available',   TRUE,  TRUE),
  ('CCU-03', 'CCU',   'available',   FALSE, TRUE),
  ('CCU-04', 'CCU',   'available',   FALSE, TRUE)
ON CONFLICT (bed_number) DO NOTHING;

-- ── OT Rooms ─────────────────────────────────────────────────
INSERT INTO ot_rooms (name, status) VALUES
  ('OT-1 (General)',    'available'),
  ('OT-2 (Cardiac)',    'available'),
  ('OT-3 (Neuro)',      'available'),
  ('OT-4 (Orthopedic)','available'),
  ('OT-5 (Emergency)',  'available')
ON CONFLICT (name) DO NOTHING;

-- ── Drugs inventory ──────────────────────────────────────────
INSERT INTO drugs (name, generic_name, category, dosage_form, strength, unit, stock_quantity, reorder_level, price_per_unit, expiry_date, manufacturer) VALUES
  ('Paracetamol 500mg',      'Paracetamol',       'Analgesic',        'Tablet',    '500mg',  'Tab',  480, 50,  0.15, '2026-12-31', 'Abbott'),
  ('Amoxicillin 250mg',      'Amoxicillin',       'Antibiotic',       'Capsule',   '250mg',  'Cap',  360, 50,  0.45, '2026-10-31', 'Cipla'),
  ('Metformin 500mg',        'Metformin HCl',     'Antidiabetic',     'Tablet',    '500mg',  'Tab',  240, 30,  0.20, '2027-03-31', 'Sun Pharma'),
  ('Atorvastatin 10mg',      'Atorvastatin',      'Statin',           'Tablet',    '10mg',   'Tab',  180, 30,  0.80, '2027-06-30', 'Ranbaxy'),
  ('Amlodipine 5mg',         'Amlodipine',        'Antihypertensive', 'Tablet',    '5mg',    'Tab',  300, 30,  0.30, '2027-01-31', 'Dr. Reddy'),
  ('Omeprazole 20mg',        'Omeprazole',        'PPI',              'Capsule',   '20mg',   'Cap',  120, 20,  0.60, '2026-09-30', 'Torrent'),
  ('Azithromycin 500mg',     'Azithromycin',      'Antibiotic',       'Tablet',    '500mg',  'Tab',   15, 20,  1.20, '2026-08-31', 'Lupin'),
  ('Ibuprofen 400mg',        'Ibuprofen',         'NSAID',            'Tablet',    '400mg',  'Tab',  200, 40,  0.25, '2027-02-28', 'Pfizer'),
  ('Insulin Glargine 100IU', 'Insulin Glargine',  'Antidiabetic',     'Injection', '100IU/ml','Vial', 45, 10, 18.50, '2026-07-31', 'Sanofi'),
  ('Normal Saline 0.9%',     'Sodium Chloride',   'IV Fluid',         'IV Bag',    '0.9%',   'Bag',   80, 20,  2.50, '2027-04-30', 'B. Braun'),
  ('Morphine 10mg',          'Morphine Sulfate',  'Opioid Analgesic', 'Injection', '10mg/ml','Amp',   30, 10, 12.00, '2026-11-30', 'Neon'),
  ('Ondansetron 4mg',        'Ondansetron',       'Antiemetic',       'Tablet',    '4mg',    'Tab',   90, 20,  0.90, '2027-05-31', 'Cipla'),
  ('Warfarin 5mg',           'Warfarin Sodium',   'Anticoagulant',    'Tablet',    '5mg',    'Tab',    8, 20,  0.70, '2026-06-30', 'Abbott'),
  ('Ceftriaxone 1g',         'Ceftriaxone',       'Antibiotic',       'Injection', '1g',     'Vial',  60, 15,  8.00, '2026-12-31', 'Aurobindo'),
  ('Dexamethasone 4mg',      'Dexamethasone',     'Corticosteroid',   'Injection', '4mg/ml', 'Amp',   35, 10,  3.50, '2027-01-31', 'Cadila')
ON CONFLICT DO NOTHING;

-- ── Bills (seeded from real patients) ────────────────────────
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
BEGIN
  FOR pat IN
    SELECT id, first_name, last_name
    FROM patients
    ORDER BY created_at
    LIMIT 40
  LOOP
    bill_no := 'BILL' || LPAD(seq::TEXT, 5, '0');
    seq := seq + 1;

    -- Random items
    items := jsonb_build_array(
      jsonb_build_object('description','Consultation Fee',       'qty',1,'unit_price',150,'total',150),
      jsonb_build_object('description','Nursing Charges',        'qty',1,'unit_price', 80,'total', 80),
      jsonb_build_object('description','Medication Charges',     'qty',1,'unit_price',round((40 + random()*200)::numeric,2),'total',round((40+random()*200)::numeric,2))
    );

    subtot := 150 + 80 + round((40 + random()*200)::numeric, 2);
    tax_amt := round(subtot * 0.05, 2);
    tot     := subtot + tax_amt;

    -- Random status
    stat := CASE floor(random()*4)::int
      WHEN 0 THEN 'paid'
      WHEN 1 THEN 'paid'
      WHEN 2 THEN 'pending'
      ELSE        'partial'
    END;

    paid := CASE stat
      WHEN 'paid'    THEN tot
      WHEN 'partial' THEN round(tot * (0.3 + random()*0.4), 2)
      ELSE 0
    END;

    bill_dt := CURRENT_DATE - floor(random()*60)::int;

    INSERT INTO bills (patient_id, bill_number, items, subtotal, tax, total, paid_amount, status, payment_method, bill_date)
    VALUES (
      pat.id, bill_no, items, subtot, tax_amt, tot, paid, stat,
      CASE floor(random()*3)::int WHEN 0 THEN 'Cash' WHEN 1 THEN 'Card' ELSE 'Insurance' END,
      bill_dt
    )
    ON CONFLICT (bill_number) DO NOTHING;
  END LOOP;
END $$;

-- ── Lab orders (linked to patients) ──────────────────────────
DO $$
DECLARE
  pat       RECORD;
  doc       RECORD;
  order_id  UUID;
  cat_id    UUID;
  order_dt  TIMESTAMPTZ;
  ord_stat  TEXT;
  prio      TEXT;
  test_names TEXT[] := ARRAY['CBC','Blood Glucose','Serum Creatinine','Urine Routine','LFT','Lipid Profile','ECG','Chest X-Ray'];
  test_vals  TEXT[] := ARRAY['Normal','98 mg/dL','1.0 mg/dL','Clear','Normal','See report','Normal sinus','Clear'];
  i         INTEGER;
BEGIN
  FOR pat IN SELECT id FROM patients ORDER BY random() LIMIT 35 LOOP
    SELECT id INTO doc FROM doctors ORDER BY random() LIMIT 1;
    order_dt := NOW() - (floor(random()*30)::int || ' days')::interval;
    ord_stat := CASE floor(random()*3)::int WHEN 0 THEN 'pending' WHEN 1 THEN 'processing' ELSE 'completed' END;
    prio     := CASE floor(random()*5)::int WHEN 0 THEN 'urgent' WHEN 1 THEN 'stat' ELSE 'normal' END;

    INSERT INTO lab_orders (patient_id, doctor_id, ordered_at, status, priority)
    VALUES (pat.id, doc, order_dt, ord_stat, prio)
    RETURNING id INTO order_id;

    -- Add 2-4 results for completed orders
    IF ord_stat = 'completed' THEN
      FOR i IN 1..( 2 + floor(random()*3)::int ) LOOP
        SELECT id INTO cat_id FROM lab_test_catalog ORDER BY random() LIMIT 1;
        INSERT INTO lab_results (order_id, test_id, test_name, value, unit, normal_range, is_abnormal, reported_at)
        VALUES (
          order_id, cat_id,
          test_names[ 1 + (floor(random()*array_length(test_names,1)))::int ],
          test_vals[  1 + (floor(random()*array_length(test_vals,1)))::int  ],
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
  pat   RECORD;
  doc   RECORD;
  drg   RECORD;
  items JSONB;
  stat  TEXT;
BEGIN
  FOR pat IN SELECT id FROM patients ORDER BY random() LIMIT 30 LOOP
    SELECT id INTO doc FROM doctors ORDER BY random() LIMIT 1;
    stat := CASE floor(random()*3)::int WHEN 0 THEN 'pending' WHEN 1 THEN 'dispensed' ELSE 'pending' END;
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
    VALUES (pat.id, doc, stat, items, NOW() - (floor(random()*20)::int || ' days')::interval);
  END LOOP;
END $$;

-- ── OT Schedules ─────────────────────────────────────────────
DO $$
DECLARE
  pat_id    UUID;
  doc_id    UUID;
  room_id   UUID;
  procs     TEXT[] := ARRAY[
    'Appendectomy','Cholecystectomy','Hernia Repair','CABG','Knee Replacement',
    'Cataract Surgery','Tonsillectomy','Cesarean Section','Hip Replacement','Bypass Surgery',
    'Laparoscopic Cholecystectomy','Spinal Fusion','Thyroidectomy','Colectomy','Mastectomy'
  ];
  anest     TEXT[] := ARRAY['General','Spinal','Epidural','Local','Regional'];
  stat      TEXT;
  sched_dt  DATE;
  i         INTEGER;
BEGIN
  FOR i IN 1..20 LOOP
    SELECT id INTO pat_id  FROM patients ORDER BY random() LIMIT 1;
    SELECT id INTO doc_id  FROM doctors  ORDER BY random() LIMIT 1;
    SELECT id INTO room_id FROM ot_rooms ORDER BY random() LIMIT 1;

    sched_dt := CURRENT_DATE + floor(random()*14 - 5)::int;
    stat := CASE
      WHEN sched_dt < CURRENT_DATE THEN
        CASE floor(random()*3)::int WHEN 0 THEN 'completed' WHEN 1 THEN 'completed' ELSE 'cancelled' END
      WHEN sched_dt = CURRENT_DATE THEN
        CASE floor(random()*2)::int WHEN 0 THEN 'scheduled' ELSE 'in-progress' END
      ELSE 'scheduled'
    END;

    INSERT INTO ot_schedules (patient_id, doctor_id, room_id, procedure_name, scheduled_date, scheduled_time, duration_minutes, status, anesthesia_type)
    VALUES (
      pat_id, doc_id, room_id,
      procs[1 + floor(random()*array_length(procs,1))::int],
      sched_dt,
      (TIME '07:00' + (floor(random()*10)::int || ' hours')::interval),
      (60 + floor(random()*5)::int * 30),
      stat,
      anest[1 + floor(random()*array_length(anest,1))::int]
    );
  END LOOP;
END $$;

-- ── Assign some ICU beds to critical patients ─────────────────
DO $$
DECLARE
  pat  RECORD;
  bed  RECORD;
BEGIN
  FOR pat IN
    SELECT id, admitted_at FROM patients
    WHERE status = 'critical' AND admitted_at IS NOT NULL AND discharged_at IS NULL
    ORDER BY random() LIMIT 4
  LOOP
    SELECT id, bed_number INTO bed FROM icu_beds WHERE status = 'available' LIMIT 1;
    IF bed.id IS NOT NULL THEN
      UPDATE icu_beds
      SET status = 'occupied', patient_id = pat.id, admitted_at = pat.admitted_at, updated_at = NOW()
      WHERE id = bed.id;
    END IF;
  END LOOP;
END $$;

\echo '✅ migrate_v3.sql complete — Billing, Lab, Pharmacy, ICU, OT tables seeded'
