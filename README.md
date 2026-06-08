# 🏥 MedOps — Hospital Management Dashboard

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Node.js-20-339933?style=for-the-badge&logo=node.js&logoColor=white" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white" />
  <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" />
</p>

<p align="center">
  A full-stack Hospital Management System built with React, Node.js, and PostgreSQL.<br/>
  Covers patient management, billing, lab, pharmacy, ICU, OT scheduling, and real-time analytics — all containerized with Docker.
</p>

<p align="center">
  <a href="https://hub.docker.com/r/himajaarabati/healthcare-frontend">
    <img src="https://img.shields.io/badge/Docker%20Hub-Frontend-2496ED?style=flat-square&logo=docker" />
  </a>
  <a href="https://hub.docker.com/r/himajaarabati/healthcare-backend">
    <img src="https://img.shields.io/badge/Docker%20Hub-Backend-2496ED?style=flat-square&logo=docker" />
  </a>
</p>

---

## 📸 Screenshots

> Add screenshots by dragging images into this section on GitHub, or place them in `docs/screenshots/`.

| Overview Dashboard | Patient Management |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Patients](docs/screenshots/patients.png) |

| Billing | Lab Orders |
|---|---|
| ![Billing](docs/screenshots/billing.png) | ![Lab](docs/screenshots/lab.png) |

| ICU Bed Grid | OT Scheduling |
|---|---|
| ![ICU](docs/screenshots/icu.png) | ![OT](docs/screenshots/ot.png) |

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                              │
│              http://localhost:8080                          │
└──────────────────────┬──────────────────────────────────────┘
                       │
┌──────────────────────▼──────────────────────────────────────┐
│              healthcare_frontend (Nginx)                    │
│              React 18 + Vite + Tailwind CSS                 │
│                                                             │
│  /             → Dashboard (Overview)                       │
│  /patients     → Patient Management                         │
│  /doctors      → Doctor Profiles                            │
│  /appointments → Appointment Scheduling                     │
│  /billing      → Billing & Payments                         │
│  /lab          → Lab Orders & Results                       │
│  /pharmacy     → Drug Inventory & Prescriptions             │
│  /icu          → ICU Bed Management                         │
│  /ot           → OT Scheduling                              │
│  /reports      → Analytics & Reports                        │
│                                                             │
│  /api/*  ──────────────────────────────────────────────────►│
└──────────────────────┬──────────────────────────────────────┘
                       │ proxy_pass
┌──────────────────────▼──────────────────────────────────────┐
│              healthcare_api (Node.js / Express)             │
│                   http://server:5000                        │
│                                                             │
│  JWT Auth · Rate Limiting · Helmet · CORS                   │
│  Controllers: auth, patients, doctors, appointments,        │
│               billing, lab, pharmacy, icu, ot, reports      │
└──────────────────────┬──────────────────────────────────────┘
                       │ pg (connection pool)
┌──────────────────────▼──────────────────────────────────────┐
│              healthcare_db (PostgreSQL 16)                  │
│                                                             │
│  Tables: users, patients, doctors, departments,             │
│          hospital_admissions, appointments, bills,          │
│          lab_test_catalog, lab_orders, lab_results,         │
│          drugs, prescriptions, icu_beds, ot_rooms,          │
│          ot_schedules, resources, patient_flow_metrics      │
└─────────────────────────────────────────────────────────────┘
```

---

## ✨ Features

### 📊 Dashboard Overview
- Live KPI cards: total patients, critical cases, today's appointments, avg wait time
- Module KPIs: ICU bed availability, pending bills, lab orders today, low-stock drug count
- 14-day patient flow area chart (admissions vs discharges)
- Department distribution pie chart and capacity bar chart
- Occupancy rate and wait-time trend chart
- ICU bed color grid, OT today timeline, recent billing panel, pending lab orders
- Pharmacy low-stock alerts and 9-tile quick-navigate panel

### 🧑‍⚕️ Patient Management
- Searchable, paginated patient registry with MRN, age, department, and status
- Patient detail panel with full info and admission history
- Register new patients with department and doctor assignment
- Discharge workflow: date/time, discharge status (recovered / transferred / against advice / deceased), and notes

### 👨‍⚕️ Doctors
- Doctor profiles with specialty, department, and contact info
- Per-doctor stats: total patients, appointments, avg wait time

### 📅 Appointments
- Filter by date range, doctor, and status
- Create appointments with patient, doctor, date/time, and visit type

### 💰 Billing
- Auto-generated bill numbers (BILL#####)
- Line-item entry with subtotal, 5% tax, and discount
- Payment status: pending / paid / overdue
- Revenue stats: total, collected, outstanding

### 🔬 Lab
- Test catalog with 15+ tests
- Order management with priority levels: routine / urgent / stat
- Result entry with value, unit, and normal-range flagging
- Abnormal result highlighting and stats

### 💊 Pharmacy
- Drug inventory with category, stock quantity, reorder level, and expiry date
- Low-stock and out-of-stock alerts
- Stock adjustment: add / subtract / set
- Prescription management and dispensing (auto-deducts stock)

### 🛏️ ICU
- 16-bed grid across multiple wards, color-coded by status
- Assign admitted patients to available beds
- Track hours in ICU per patient
- Occupancy rate stats by ward

### 🔪 OT (Operating Theatre)
- 5 OT rooms with schedule management
- Procedure timeline for today's operations
- Status workflow: scheduled → in progress → completed / cancelled
- Duration tracking per procedure

### 📈 Reports
- Configurable date-range analytics
- Patient flow, department breakdowns, occupancy trends

---

## 🚀 Quick Start

### Option 1 — Docker (Recommended)

```bash
# 1. Clone the repo
git clone https://github.com/Himaja989/healthcare-dashboard.git
cd healthcare-dashboard

# 2. Start all services
docker compose up -d

# 3. Seed the database
docker compose --profile seed run --rm seed

# 4. Open the app
open http://localhost:8080
```

**Login:** `admin@hospital.com` / `Admin@1234`

---

### Option 2 — Pull from Docker Hub

Create a `docker-compose.yml`:

```yaml
services:
  db:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: healthcare_dashboard
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    volumes:
      - postgres_data:/var/lib/postgresql/data

  server:
    image: himajaarabati/healthcare-backend:latest
    environment:
      DB_HOST: db
      DB_PORT: 5432
      DB_NAME: healthcare_dashboard
      DB_USER: postgres
      DB_PASSWORD: postgres
      JWT_SECRET: change_this_in_production
      JWT_EXPIRES_IN: 7d
      NODE_ENV: production
      PORT: 5000
    depends_on:
      - db
    ports:
      - "5000:5000"

  client:
    image: himajaarabati/healthcare-frontend:latest
    ports:
      - "8080:80"
    depends_on:
      - server

volumes:
  postgres_data:
```

```bash
docker compose up -d
```

---

### Option 3 — Local Development

```bash
# Database
createdb healthcare_dashboard
psql -d healthcare_dashboard -f server/src/db/schema.sql
psql -d healthcare_dashboard -f server/src/db/migrate_doctors.sql
psql -d healthcare_dashboard -f server/src/db/migrate_v2.sql
psql -d healthcare_dashboard -f server/src/db/migrate_v3.sql

# Backend
cd server
cp .env.example .env    # fill in DB credentials and JWT secret
npm install
node src/db/seed.js
node src/index.js       # http://localhost:5000

# Frontend (new terminal)
cd client
npm install
npm run dev             # http://localhost:5173
```

---

## 🐳 Docker Hub Images

| Image | Pull |
|-------|------|
| [himajaarabati/healthcare-frontend](https://hub.docker.com/r/himajaarabati/healthcare-frontend) | `docker pull himajaarabati/healthcare-frontend` |
| [himajaarabati/healthcare-backend](https://hub.docker.com/r/himajaarabati/healthcare-backend) | `docker pull himajaarabati/healthcare-backend` |

---

## 🔌 API Reference

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/auth/me` | Current user info |

### Patients
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/patients` | List patients (paginated, filterable) |
| POST | `/api/patients` | Register new patient |
| GET | `/api/patients/:id` | Patient detail |
| PATCH | `/api/patients/:id/discharge` | Discharge patient |

### Appointments
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/appointments` | List appointments |
| POST | `/api/appointments` | Create appointment |
| GET | `/api/appointments/stats` | Analytics |

### Billing
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/billing` | List bills |
| POST | `/api/billing` | Create bill |
| GET | `/api/billing/stats` | Revenue stats |
| PATCH | `/api/billing/:id/pay` | Mark as paid |

### Lab
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/lab/catalog` | Test catalog |
| GET | `/api/lab/orders` | List orders |
| POST | `/api/lab/orders` | Create order |
| POST | `/api/lab/orders/:id/results` | Enter results |
| GET | `/api/lab/orders/stats` | Lab statistics |

### Pharmacy
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/pharmacy/drugs` | Drug inventory |
| PATCH | `/api/pharmacy/drugs/:id/stock` | Update stock |
| GET | `/api/pharmacy/prescriptions` | Prescriptions |
| POST | `/api/pharmacy/prescriptions` | Create prescription |
| POST | `/api/pharmacy/prescriptions/:id/dispense` | Dispense |

### ICU
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/icu` | All beds with patient info |
| GET | `/api/icu/stats` | Occupancy stats |
| POST | `/api/icu/:id/assign` | Assign patient to bed |
| POST | `/api/icu/:id/release` | Release bed |

### OT
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/ot/rooms` | OT rooms |
| GET | `/api/ot/schedules` | All schedules |
| GET | `/api/ot/stats` | Stats + today's schedule |
| POST | `/api/ot/schedules` | Create schedule |
| PATCH | `/api/ot/schedules/:id/status` | Update status |

### Reports
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/reports/kpis` | Dashboard KPIs |
| GET | `/api/reports/flow` | Patient flow metrics |
| GET | `/api/reports/departments` | Department breakdown |

---

## 📁 Project Structure

```
healthcare-dashboard/
├── client/                        # React frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout/            # Header (notifications), Sidebar
│   │   │   └── UI/                # StatCard, shared components
│   │   ├── context/               # AuthContext (JWT)
│   │   ├── hooks/                 # useFetch
│   │   ├── pages/
│   │   │   ├── Dashboard.jsx      # Full overview with all module summaries
│   │   │   ├── Patients.jsx       # + discharge modal + add patient
│   │   │   ├── Doctors.jsx
│   │   │   ├── Appointments.jsx
│   │   │   ├── Billing.jsx
│   │   │   ├── Lab.jsx
│   │   │   ├── Pharmacy.jsx
│   │   │   ├── ICU.jsx
│   │   │   ├── OT.jsx
│   │   │   └── Reports.jsx
│   │   └── services/
│   │       └── api.js             # Axios API layer (all 10 modules)
│   └── Dockerfile                 # Multi-stage: Node build → Nginx
│
├── server/                        # Express backend
│   ├── src/
│   │   ├── controllers/           # One controller per module
│   │   ├── middleware/            # JWT auth, error handler
│   │   ├── routes/                # Route files per module
│   │   └── db/
│   │       ├── schema.sql
│   │       ├── migrate_doctors.sql
│   │       ├── migrate_v2.sql
│   │       ├── migrate_v3.sql     # Billing, Lab, Pharmacy, ICU, OT tables
│   │       └── seed.js            # 80 patients, 30 doctors, appointments...
│   └── Dockerfile                 # Multi-stage: deps → production
│
├── docker-compose.yml             # db + server + client + seed profile
└── .github/workflows/             # CI/CD pipeline
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, Vite, Tailwind CSS, React Router, Recharts |
| Backend | Node.js 20, Express.js, JWT, bcrypt, Helmet, express-rate-limit |
| Database | PostgreSQL 16 |
| HTTP Client | Axios |
| Containerization | Docker, docker-compose |
| Web Server | Nginx Alpine |
| CI/CD | GitHub Actions |

---

## 👩‍💻 Author

**Himaja Arabati**
- GitHub: [@Himaja989](https://github.com/Himaja989)
- Docker Hub: [himajaarabati](https://hub.docker.com/u/himajaarabati)
- Email: hxa24890@ucmo.edu
