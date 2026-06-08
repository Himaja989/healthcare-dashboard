import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users, Calendar, AlertTriangle, Clock,
  UserCheck, Bed, Stethoscope, X, ArrowRight,
  Activity, Receipt, FlaskConical, Pill, Scissors,
  CheckCircle2, ChevronRight, DollarSign
} from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { format, subDays, differenceInYears } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import {
  reportsAPI, patientsAPI, appointmentsAPI,
  icuAPI, otAPI, billingAPI, labAPI, pharmacyAPI
} from '../services/api';
import useFetch from '../hooks/useFetch';

const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-neutral-200 rounded-xl shadow-lg p-3 text-sm">
      <p className="font-semibold text-neutral-700 mb-1">{label}</p>
      {payload.map((entry, i) => (
        <p key={i} style={{ color: entry.color }} className="text-xs">
          {entry.name}: <span className="font-medium">{entry.value}</span>
        </p>
      ))}
    </div>
  );
};

const statusColors = {
  active:     { bg: 'bg-primary-50',  text: 'text-primary-700',  dot: 'bg-primary-500'  },
  stable:     { bg: 'bg-success-50',  text: 'text-success-700',  dot: 'bg-success-500'  },
  critical:   { bg: 'bg-danger-50',   text: 'text-danger-700',   dot: 'bg-danger-500'   },
  discharged: { bg: 'bg-neutral-100', text: 'text-neutral-600',  dot: 'bg-neutral-400'  },
};

// ── Patient List Modal ────────────────────────────────────────────────────────
const PatientListModal = ({ title, subtitle, statusFilter, onClose, onNavigate }) => {
  const params = { limit: 50 };
  if (statusFilter) params.status = statusFilter;
  const { data, loading } = useFetch(() => patientsAPI.getAll(params));
  const patients = data?.data || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col animate-fade-in">
        <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-100">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">{title}</h2>
            <p className="text-sm text-neutral-500 mt-0.5">{subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onNavigate} className="btn-secondary text-xs gap-1.5">
              View Full Page <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-500">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-14 rounded-xl" />)}
            </div>
          ) : patients.length === 0 ? (
            <div className="p-12 text-center text-neutral-400">No patients found</div>
          ) : (
            <table className="w-full">
              <thead className="bg-neutral-50 sticky top-0 border-b border-neutral-100">
                <tr>
                  {['Patient Name', 'MRN', 'Age', 'Department', 'Status', 'Admitted'].map(h => (
                    <th key={h} className="table-header text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => {
                  const sc = statusColors[p.status] || statusColors.discharged;
                  return (
                    <tr key={p.id} className="table-row">
                      <td className="table-cell">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-xs font-bold flex-shrink-0">
                            {p.first_name?.charAt(0)}{p.last_name?.charAt(0)}
                          </div>
                          <span className="font-medium text-neutral-900 text-sm">{p.first_name} {p.last_name}</span>
                        </div>
                      </td>
                      <td className="table-cell font-mono text-xs text-neutral-500">{p.mrn}</td>
                      <td className="table-cell text-sm text-neutral-600">
                        {p.date_of_birth ? differenceInYears(new Date(), new Date(p.date_of_birth)) : '—'}y
                      </td>
                      <td className="table-cell">
                        <span className="badge badge-blue text-xs">{p.dept_code || '—'}</span>
                      </td>
                      <td className="table-cell">
                        <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${sc.bg} ${sc.text}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                          {p.status}
                        </span>
                      </td>
                      <td className="table-cell text-xs text-neutral-500">
                        {p.admitted_at ? format(new Date(p.admitted_at), 'MMM d, yyyy') : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        <div className="px-6 py-3 border-t border-neutral-100 bg-neutral-50 rounded-b-2xl">
          <p className="text-xs text-neutral-400 text-center">
            Showing {patients.length} of {data?.pagination?.total || 0} patients ·
            <button onClick={onNavigate} className="text-primary-600 hover:underline ml-1">View all →</button>
          </p>
        </div>
      </div>
    </div>
  );
};

// ── Appointment List Modal ────────────────────────────────────────────────────
const AppointmentListModal = ({ onClose, onNavigate }) => {
  const today = format(new Date(), 'yyyy-MM-dd');
  const { data, loading } = useFetch(() =>
    appointmentsAPI.getAll({ date_from: today, date_to: today, limit: 50 })
  );
  const appointments = data?.data || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col animate-fade-in">
        <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-100">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">Today's Appointments</h2>
            <p className="text-sm text-neutral-500 mt-0.5">{format(new Date(), 'MMMM d, yyyy')}</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={onNavigate} className="btn-secondary text-xs gap-1.5">
              View Full Page <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button onClick={onClose} className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-500">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1">
          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-14 rounded-xl" />)}
            </div>
          ) : appointments.length === 0 ? (
            <div className="p-12 text-center text-neutral-400">No appointments today</div>
          ) : (
            <table className="w-full">
              <thead className="bg-neutral-50 sticky top-0 border-b border-neutral-100">
                <tr>
                  {['Time', 'Patient', 'Doctor', 'Type', 'Status', 'Wait'].map(h => (
                    <th key={h} className="table-header text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {appointments.map((a) => (
                  <tr key={a.id} className="table-row">
                    <td className="table-cell font-mono text-xs text-neutral-600">{a.appointment_time?.slice(0, 5)}</td>
                    <td className="table-cell font-medium text-sm text-neutral-900">{a.patient_name}</td>
                    <td className="table-cell text-xs text-neutral-600">{a.doctor_name}</td>
                    <td className="table-cell">
                      <span className="badge badge-blue capitalize text-xs">{a.visit_type}</span>
                    </td>
                    <td className="table-cell">
                      <span className={`badge capitalize text-xs ${
                        a.status === 'completed' ? 'badge-green' :
                        a.status === 'cancelled' ? 'badge-red' :
                        a.status === 'no-show'   ? 'badge-yellow' : 'badge-blue'
                      }`}>{a.status}</span>
                    </td>
                    <td className="table-cell text-xs text-neutral-500">
                      {a.wait_time_minutes > 0 ? `${a.wait_time_minutes}m` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="px-6 py-3 border-t border-neutral-100 bg-neutral-50 rounded-b-2xl">
          <p className="text-xs text-neutral-400 text-center">
            {appointments.length} appointments today ·
            <button onClick={onNavigate} className="text-primary-600 hover:underline ml-1">View full page →</button>
          </p>
        </div>
      </div>
    </div>
  );
};

// ── ICU Bed Mini-Grid ─────────────────────────────────────────────────────────
const ICUBedGrid = ({ onNavigate }) => {
  const { data, loading } = useFetch(() => icuAPI.getBeds({}));
  const beds = data?.data || [];

  const bedColor = (status) => {
    if (status === 'occupied')    return 'bg-red-400';
    if (status === 'available')   return 'bg-green-400';
    if (status === 'maintenance') return 'bg-yellow-400';
    return 'bg-neutral-300';
  };

  return (
    <div className="card h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-neutral-900">ICU Bed Status</h3>
          <p className="text-xs text-neutral-500 mt-0.5">
            {beds.filter(b => b.status === 'available').length} of {beds.length} available
          </p>
        </div>
        <button onClick={onNavigate} className="text-xs text-primary-600 hover:underline flex items-center gap-1">
          Full view <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="skeleton h-32 rounded-xl" />
      ) : (
        <div className="grid grid-cols-8 gap-1.5 mb-3">
          {beds.map((b) => (
            <div
              key={b.id}
              title={`${b.bed_number} – ${b.status}${b.patient_name ? ` (${b.patient_name})` : ''}`}
              className={`h-5 rounded ${bedColor(b.status)} cursor-default`}
            />
          ))}
        </div>
      )}

      <div className="flex items-center gap-4 mt-auto pt-2 text-xs">
        {[
          { color: 'bg-green-400',  label: 'Available'    },
          { color: 'bg-red-400',    label: 'Occupied'     },
          { color: 'bg-yellow-400', label: 'Maintenance'  },
        ].map(({ color, label }) => (
          <div key={label} className="flex items-center gap-1.5">
            <div className={`w-2.5 h-2.5 rounded ${color}`} />
            <span className="text-neutral-500">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── OT Today Schedule ─────────────────────────────────────────────────────────
const OTTodayPanel = ({ onNavigate }) => {
  const { data, loading } = useFetch(() => otAPI.getStats());
  const todaySchedule = data?.today_schedule || [];

  const statusBadge = (s) => {
    if (s === 'completed')   return 'badge-green';
    if (s === 'in_progress') return 'badge-blue';
    if (s === 'cancelled')   return 'badge-red';
    return 'badge-yellow';
  };

  return (
    <div className="card h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-neutral-900">OT Today</h3>
          <p className="text-xs text-neutral-500 mt-0.5">{format(new Date(), 'MMMM d, yyyy')}</p>
        </div>
        <button onClick={onNavigate} className="text-xs text-primary-600 hover:underline flex items-center gap-1">
          Full view <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-12 rounded-lg" />)}
        </div>
      ) : todaySchedule.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-neutral-400 text-sm">
          No OT scheduled today
        </div>
      ) : (
        <div className="space-y-2 flex-1 overflow-y-auto">
          {todaySchedule.slice(0, 5).map((s) => (
            <div key={s.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-neutral-50 hover:bg-neutral-100 transition-colors">
              <div className="text-center w-14 flex-shrink-0">
                <p className="text-xs font-mono font-semibold text-neutral-700">
                  {s.scheduled_start ? format(new Date(s.scheduled_start), 'HH:mm') : '—'}
                </p>
                <p className="text-[10px] text-neutral-400">
                  {s.duration_minutes ? `${s.duration_minutes}m` : ''}
                </p>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-neutral-800 truncate">{s.procedure_name}</p>
                <p className="text-[10px] text-neutral-500 truncate">{s.patient_name} · {s.room_name}</p>
              </div>
              <span className={`badge text-[10px] capitalize flex-shrink-0 ${statusBadge(s.status)}`}>
                {s.status?.replace('_', ' ')}
              </span>
            </div>
          ))}
          {todaySchedule.length > 5 && (
            <p className="text-xs text-neutral-400 text-center pt-1">
              +{todaySchedule.length - 5} more ·
              <button onClick={onNavigate} className="text-primary-600 hover:underline ml-1">view all</button>
            </p>
          )}
        </div>
      )}
    </div>
  );
};

// ── Recent Billing ────────────────────────────────────────────────────────────
const RecentBillingPanel = ({ onNavigate }) => {
  const { data, loading } = useFetch(() => billingAPI.getAll({ limit: 6 }));
  const bills = data?.data || [];

  return (
    <div className="card h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-neutral-900">Recent Billing</h3>
          <p className="text-xs text-neutral-500 mt-0.5">Latest transactions</p>
        </div>
        <button onClick={onNavigate} className="text-xs text-primary-600 hover:underline flex items-center gap-1">
          Full view <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-10 rounded-lg" />)}
        </div>
      ) : bills.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-neutral-400 text-sm">No bills yet</div>
      ) : (
        <div className="space-y-2 flex-1 overflow-y-auto">
          {bills.map((b) => (
            <div key={b.id} className="flex items-center justify-between p-2.5 rounded-lg bg-neutral-50 hover:bg-neutral-100 transition-colors">
              <div className="min-w-0">
                <p className="text-xs font-medium text-neutral-800 truncate">{b.patient_name}</p>
                <p className="text-[10px] text-neutral-500 font-mono">{b.bill_number}</p>
              </div>
              <div className="text-right flex-shrink-0 ml-2">
                <p className="text-xs font-semibold text-neutral-800">${Number(b.total_amount).toFixed(2)}</p>
                <span className={`badge text-[10px] ${
                  b.payment_status === 'paid'    ? 'badge-green' :
                  b.payment_status === 'overdue' ? 'badge-red'   : 'badge-yellow'
                }`}>{b.payment_status}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Lab Alerts Panel ──────────────────────────────────────────────────────────
const LabAlertsPanel = ({ onNavigate }) => {
  const { data, loading } = useFetch(() => labAPI.getOrders({ status: 'pending', limit: 6 }));
  const orders = data?.data || [];

  const priorityColor = (p) => {
    if (p === 'stat')   return 'text-red-600 bg-red-50 border-red-100';
    if (p === 'urgent') return 'text-orange-600 bg-orange-50 border-orange-100';
    return 'text-blue-600 bg-blue-50 border-blue-100';
  };

  return (
    <div className="card h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-neutral-900">Pending Lab Orders</h3>
          <p className="text-xs text-neutral-500 mt-0.5">Awaiting results</p>
        </div>
        <button onClick={onNavigate} className="text-xs text-primary-600 hover:underline flex items-center gap-1">
          Full view <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-10 rounded-lg" />)}
        </div>
      ) : orders.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto mb-2" />
            <p className="text-sm text-neutral-400">No pending orders</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2 flex-1 overflow-y-auto">
          {orders.map((o) => (
            <div key={o.id} className={`flex items-center justify-between p-2.5 rounded-lg border text-xs ${priorityColor(o.priority)}`}>
              <div className="min-w-0">
                <p className="font-medium truncate">{o.patient_name}</p>
                <p className="text-[10px] opacity-70 truncate">{o.test_name}</p>
              </div>
              <span className="badge text-[10px] capitalize flex-shrink-0 ml-2">{o.priority}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Pharmacy Low Stock ────────────────────────────────────────────────────────
const PharmacyAlerts = ({ onNavigate }) => {
  const { data, loading } = useFetch(() => pharmacyAPI.getDrugs({ low_stock: true, limit: 5 }));
  const drugs = data?.data || [];

  return (
    <div className="card h-full flex flex-col">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-neutral-900">Low Stock Drugs</h3>
          <p className="text-xs text-neutral-500 mt-0.5">Pharmacy alerts</p>
        </div>
        <button onClick={onNavigate} className="text-xs text-primary-600 hover:underline flex items-center gap-1">
          Full view <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="skeleton h-10 rounded-lg" />)}
        </div>
      ) : drugs.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <CheckCircle2 className="w-8 h-8 text-green-400 mx-auto mb-2" />
            <p className="text-sm text-neutral-400">Stock levels OK</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2 flex-1 overflow-y-auto">
          {drugs.map((d) => (
            <div key={d.id} className="flex items-center justify-between p-2.5 rounded-lg bg-orange-50 border border-orange-100">
              <div className="min-w-0">
                <p className="text-xs font-medium text-orange-800 truncate">{d.name}</p>
                <p className="text-[10px] text-orange-600">{d.category}</p>
              </div>
              <div className="text-right flex-shrink-0 ml-2">
                <p className="text-xs font-bold text-orange-700">{d.stock_quantity}</p>
                <p className="text-[10px] text-orange-500">/ {d.reorder_level} min</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
const Dashboard = () => {
  const navigate = useNavigate();
  const [modal, setModal] = useState(null);

  const { data: kpis,          loading: kpiLoading  } = useFetch(() => reportsAPI.getKPIs());
  const { data: flow,          loading: flowLoading } = useFetch(() =>
    reportsAPI.getFlow({
      date_from: format(subDays(new Date(), 13), 'yyyy-MM-dd'),
      date_to:   format(new Date(), 'yyyy-MM-dd')
    })
  );
  const { data: depts }        = useFetch(() => reportsAPI.getDepartments());
  const { data: icuStats }     = useFetch(() => icuAPI.getStats());
  const { data: billingStats } = useFetch(() => billingAPI.getStats());
  const { data: labStats }     = useFetch(() => labAPI.getStats());
  const { data: drugStats }    = useFetch(() => pharmacyAPI.getDrugStats());

  const deptChartData = (depts || []).slice(0, 6).map(d => ({
    name: d.name?.split(' ')[0],
    patients: parseInt(d.patient_count) || 0,
    capacity: d.capacity || 0
  }));

  const pieData = (depts || []).slice(0, 6).map(d => ({
    name: d.name,
    value: parseInt(d.patient_count) || 0
  }));

  const alertItems = [
    { type: 'critical', message: `${kpis?.patients?.critical || 0} patients in critical condition`, time: 'Now'    },
    { type: 'warning',  message: `${drugStats?.low_stock || 0} drugs below reorder level`,          time: 'Live'   },
    { type: 'warning',  message: `${labStats?.pending || 0} lab orders pending results`,            time: 'Live'   },
    { type: 'info',     message: `${kpis?.appointments?.today_total || 0} appointments scheduled today`, time: '1h ago' },
  ];

  return (
    <div className="space-y-6">

      {/* ── Row 1: Core KPIs ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Patients"
          value={kpis?.patients?.total?.toLocaleString()}
          subtitle={`${kpis?.patients?.new_today || 0} admitted today`}
          icon={Users} color="primary" loading={kpiLoading}
          trend="up" trendValue={`+${kpis?.patients?.new_today || 0} today`}
          onClick={() => setModal('all-patients')}
        />
        <StatCard
          title="Critical Patients"
          value={kpis?.patients?.critical}
          subtitle={`${kpis?.patients?.active || 0} active admissions`}
          icon={AlertTriangle} color="danger" loading={kpiLoading}
          onClick={() => setModal('critical')}
        />
        <StatCard
          title="Today's Appointments"
          value={kpis?.appointments?.today_total}
          subtitle={`${kpis?.appointments?.today_completed || 0} completed`}
          icon={Calendar} color="success" loading={kpiLoading}
          onClick={() => setModal('appointments')}
        />
        <StatCard
          title="Avg Wait Time"
          value={kpis?.appointments?.today_avg_wait ? `${kpis.appointments.today_avg_wait}m` : '—'}
          subtitle={`${kpis?.resources?.avg_utilization || 0}% resource utilization`}
          icon={Clock} color="warning" loading={kpiLoading}
          onClick={() => navigate('/reports')}
        />
      </div>

      {/* ── Row 2: Module KPIs ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="ICU Beds Available"
          value={icuStats ? `${icuStats.available_beds ?? '—'}/${icuStats.total_beds ?? '—'}` : '—'}
          subtitle={`${icuStats?.occupancy_rate ?? 0}% occupancy rate`}
          icon={Bed} color="primary" loading={!icuStats}
          onClick={() => navigate('/icu')}
        />
        <StatCard
          title="Pending Bills"
          value={billingStats?.pending_count ?? '—'}
          subtitle={`$${Number(billingStats?.outstanding_amount || 0).toLocaleString()} outstanding`}
          icon={Receipt} color="warning" loading={!billingStats}
          onClick={() => navigate('/billing')}
        />
        <StatCard
          title="Lab Orders Today"
          value={labStats?.total_today ?? '—'}
          subtitle={`${labStats?.abnormal_results || 0} abnormal results`}
          icon={FlaskConical} color="danger" loading={!labStats}
          onClick={() => navigate('/lab')}
        />
        <StatCard
          title="Low Stock Drugs"
          value={drugStats?.low_stock ?? '—'}
          subtitle={`${drugStats?.out_of_stock || 0} out of stock`}
          icon={Pill} color="warning" loading={!drugStats}
          onClick={() => navigate('/pharmacy')}
        />
      </div>

      {/* ── Row 3: Patient flow + Dept pie ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-semibold text-neutral-900">Patient Flow</h3>
              <p className="text-xs text-neutral-500 mt-0.5">Admissions & discharges over 14 days</p>
            </div>
            <span className="badge badge-blue">14 days</span>
          </div>
          {flowLoading ? <div className="skeleton h-64 rounded-xl" /> : (
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={flow?.daily || []}>
                <defs>
                  <linearGradient id="admGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="disGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM d')} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend iconType="circle" iconSize={8} />
                <Area type="monotone" dataKey="admissions" stroke="#3b82f6" strokeWidth={2} fill="url(#admGrad)" name="Admissions" />
                <Area type="monotone" dataKey="discharges"  stroke="#22c55e" strokeWidth={2} fill="url(#disGrad)" name="Discharges" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className="card">
          <div className="mb-6">
            <h3 className="font-semibold text-neutral-900">Patients by Dept.</h3>
            <p className="text-xs text-neutral-500 mt-0.5">Current distribution</p>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>
                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v, n) => [v, n]} />
            </PieChart>
          </ResponsiveContainer>
          <div className="mt-3 space-y-1.5">
            {pieData.slice(0, 4).map((d, i) => (
              <div key={i} className="flex items-center justify-between text-xs cursor-pointer hover:bg-neutral-50 px-1 py-0.5 rounded" onClick={() => navigate('/patients')}>
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="text-neutral-600 truncate max-w-[100px]">{d.name}</span>
                </div>
                <span className="font-medium text-neutral-800">{d.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Row 4: Dept capacity + Alerts + Resources ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 card">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-semibold text-neutral-900">Department Capacity</h3>
              <p className="text-xs text-neutral-500 mt-0.5">Patients vs. capacity by department</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={deptChartData} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend iconType="square" iconSize={8} />
              <Bar dataKey="patients" fill="#3b82f6" name="Patients" radius={[3, 3, 0, 0]} />
              <Bar dataKey="capacity" fill="#e2e8f0" name="Capacity" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-4">
          <div className="card">
            <h3 className="font-semibold text-neutral-900 mb-4">Live Alerts</h3>
            <div className="space-y-3">
              {alertItems.map((a, i) => (
                <div key={i} className={`flex gap-3 p-3 rounded-lg border text-sm ${
                  a.type === 'critical' ? 'bg-danger-50 border-danger-100' :
                  a.type === 'warning'  ? 'bg-warning-50 border-warning-100' :
                  'bg-primary-50 border-primary-100'
                }`}>
                  <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 animate-pulse ${
                    a.type === 'critical' ? 'bg-danger-500' :
                    a.type === 'warning'  ? 'bg-warning-500' : 'bg-primary-500'
                  }`} />
                  <div>
                    <p className={`text-xs font-medium ${
                      a.type === 'critical' ? 'text-danger-700' :
                      a.type === 'warning'  ? 'text-warning-700' : 'text-primary-700'
                    }`}>{a.message}</p>
                    <p className="text-xs text-neutral-500 mt-0.5">{a.time}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 className="font-semibold text-neutral-900 mb-3">Resource Snapshot</h3>
            <div className="space-y-3">
              {[
                { label: 'Beds Available', value: kpis?.resources?.available, total: kpis?.resources?.total_resources, icon: Bed,        color: 'primary' },
                { label: 'Active Patients', value: kpis?.patients?.active,                                             icon: UserCheck,  color: 'success' },
                { label: 'Weekly Appts',    value: kpis?.appointments?.week_total,                                     icon: Stethoscope, color: 'warning' }
              ].map((item, i) => (
                <div key={i} className="flex items-center gap-3">
                  <item.icon className={`w-4 h-4 text-${item.color}-500`} />
                  <div className="flex-1">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-neutral-600">{item.label}</span>
                      <span className="font-semibold text-neutral-800">
                        {item.value ?? '—'}{item.total ? `/${item.total}` : ''}
                      </span>
                    </div>
                    {item.total && (
                      <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                        <div className={`h-full rounded-full bg-${item.color}-500`}
                          style={{ width: `${Math.min(100, (item.value / item.total) * 100)}%` }} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Row 5: Occupancy trend ── */}
      <div className="card">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="font-semibold text-neutral-900">Occupancy Rate & Wait Times</h3>
            <p className="text-xs text-neutral-500 mt-0.5">Hospital-wide daily trends</p>
          </div>
        </div>
        {flowLoading ? <div className="skeleton h-48 rounded-xl" /> : (
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={flow?.daily || []}>
              <defs>
                <linearGradient id="occGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="waitGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM d')} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend iconType="circle" iconSize={8} />
              <Area type="monotone" dataKey="occupancy" stroke="#8b5cf6" strokeWidth={2} fill="url(#occGrad)" name="Occupancy %" />
              <Area type="monotone" dataKey="avg_wait"  stroke="#f59e0b" strokeWidth={2} fill="url(#waitGrad)" name="Avg Wait (min)" />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Row 6: ICU grid + OT today ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ICUBedGrid   onNavigate={() => navigate('/icu')} />
        <OTTodayPanel onNavigate={() => navigate('/ot')}  />
      </div>

      {/* ── Row 7: Recent Billing + Lab Alerts ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <RecentBillingPanel onNavigate={() => navigate('/billing')} />
        <LabAlertsPanel     onNavigate={() => navigate('/lab')}     />
      </div>

      {/* ── Row 8: Pharmacy Alerts + Quick Nav ── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <PharmacyAlerts onNavigate={() => navigate('/pharmacy')} />

        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-4">Quick Navigate</h3>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Patients',     icon: Users,        path: '/patients',     color: 'bg-blue-50   text-blue-600'   },
              { label: 'Doctors',      icon: Stethoscope,  path: '/doctors',      color: 'bg-green-50  text-green-600'  },
              { label: 'Appointments', icon: Calendar,     path: '/appointments', color: 'bg-purple-50 text-purple-600' },
              { label: 'Billing',      icon: Receipt,      path: '/billing',      color: 'bg-yellow-50 text-yellow-600' },
              { label: 'Lab',          icon: FlaskConical, path: '/lab',          color: 'bg-red-50    text-red-600'    },
              { label: 'Pharmacy',     icon: Pill,         path: '/pharmacy',     color: 'bg-orange-50 text-orange-600' },
              { label: 'ICU',          icon: Bed,          path: '/icu',          color: 'bg-cyan-50   text-cyan-600'   },
              { label: 'OT',           icon: Scissors,     path: '/ot',           color: 'bg-pink-50   text-pink-600'   },
              { label: 'Reports',      icon: Activity,     path: '/reports',      color: 'bg-indigo-50 text-indigo-600' },
            ].map(({ label, icon: Icon, path, color }) => (
              <button
                key={path}
                onClick={() => navigate(path)}
                className={`flex flex-col items-center gap-2 p-3 rounded-xl ${color} hover:opacity-80 transition-opacity`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-xs font-medium">{label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Modals ── */}
      {modal === 'all-patients' && (
        <PatientListModal
          title="All Patients"
          subtitle="Complete patient registry"
          statusFilter=""
          onClose={() => setModal(null)}
          onNavigate={() => { setModal(null); navigate('/patients'); }}
        />
      )}
      {modal === 'critical' && (
        <PatientListModal
          title="Critical Patients"
          subtitle="Patients requiring immediate attention"
          statusFilter="critical"
          onClose={() => setModal(null)}
          onNavigate={() => { setModal(null); navigate('/patients'); }}
        />
      )}
      {modal === 'appointments' && (
        <AppointmentListModal
          onClose={() => setModal(null)}
          onNavigate={() => { setModal(null); navigate('/appointments'); }}
        />
      )}
    </div>
  );
};

export default Dashboard;
