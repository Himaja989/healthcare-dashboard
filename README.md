# 🏥 MedOps — Healthcare Operations Dashboard

A full-stack web application for hospital staff to monitor patient flow, appointments, resource utilization, and operational metrics in real time.

## Tech Stack

| Layer | Technologies |
|-------|-------------|
| **Frontend** | React 18, Vite, Tailwind CSS, Recharts, React Router |
| **Backend** | Node.js, Express.js, REST API, JWT Auth |
| **Database** | PostgreSQL 16 |
| **DevOps** | Docker, docker-compose, GitHub Actions CI/CD |
| **Deployment** | AWS / Azure (SSH deploy via CI/CD) |

## Features

- **Dashboard** — Live KPI cards, patient flow area charts, department capacity bar charts, occupancy trends
- **Patients** — Filterable registry table with pagination, department breakdown, status tracking
- **Appointments** — Daily volume charts, wait time trends, filter by date/department/type/status
- **Resources** — Bed, equipment, staff, room utilization with radial and bar charts
- **Reports** — Configurable date-range reports with CSV export for managers
- **Auth** — JWT-based login, role-based access (admin / manager / staff), secure middleware

## Quick Start (Local)

### Prerequisites
- Node.js 20+
- PostgreSQL 16
- npm

### 1. Database
```bash
createdb healthcare_dashboard
psql -d healthcare_dashboard -f server/src/db/schema.sql
```

### 2. Backend
```bash
cd server
cp .env.example .env      # fill in your DB credentials & JWT secret
npm install
npm run seed              # populate with realistic sample data
npm run dev               # runs on http://localhost:5000
```

### 3. Frontend
```bash
cd client
npm install
npm run dev               # runs on http://localhost:3000
```

### Demo Login
| Field | Value |
|-------|-------|
| Email | `admin@hospital.com` |
| Password | `Admin@1234` |

## Docker (Full Stack)

```bash
# Start everything
docker compose up -d

# Seed the database
docker compose --profile seed up seed

# Open http://localhost
```

## CI/CD

GitHub Actions pipeline (`.github/workflows/ci-cd.yml`):
1. **Test** — runs Jest against a Postgres service container
2. **Build** — lints and builds the React app
3. **Docker** — builds and pushes images to GitHub Container Registry
4. **Deploy** — SSH deploy to production server on `main` merge

Add these secrets to your GitHub repo:
- `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_KEY`
- `HEALTH_CHECK_URL`

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/login` | Login, returns JWT |
| GET | `/api/auth/me` | Current user |
| GET | `/api/reports/kpis` | Dashboard KPI summary |
| GET | `/api/reports/flow` | Patient flow metrics |
| GET | `/api/patients` | Patient list (paginated, filterable) |
| GET | `/api/patients/stats` | Patient statistics |
| GET | `/api/appointments` | Appointment list |
| GET | `/api/appointments/stats` | Appointment analytics |
| GET | `/api/resources` | Resource inventory |
| GET | `/api/resources/summary` | Resource utilization summary |

## Project Structure

```
├── client/                 # React frontend
│   ├── src/
│   │   ├── components/     # Layout, Charts, UI components
│   │   ├── context/        # Auth context
│   │   ├── hooks/          # useFetch hook
│   │   ├── pages/          # Dashboard, Patients, Appointments, Resources, Reports
│   │   └── services/       # Axios API layer
│   └── Dockerfile
├── server/                 # Express backend
│   ├── src/
│   │   ├── controllers/    # Business logic
│   │   ├── middleware/     # JWT auth, error handler
│   │   ├── routes/         # API routes
│   │   └── db/             # Schema, seed, connection pool
│   └── Dockerfile
├── docker-compose.yml
└── .github/workflows/      # CI/CD pipeline
```
