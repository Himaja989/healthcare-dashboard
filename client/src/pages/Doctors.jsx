import React, { useState } from 'react';
import {
  Stethoscope, Users, X, Award,
  Phone, Mail, MapPin, ChevronLeft, ChevronRight,
  Activity, TrendingUp, UserCheck, UserMinus,
  CalendarDays, Clock, ClipboardList
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, PieChart, Pie
} from 'recharts';
import { format, differenceInYears, differenceInDays } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import FilterBar, { FilterSelect, FilterInput } from '../components/UI/FilterBar';
import { doctorsAPI } from '../services/api';
import useFetch from '../hooks/useFetch';

const DEPARTMENTS = ['Emergency', 'Cardiology', 'Orthopedics', 'Neurology', 'Pediatrics', 'Oncology', 'General Surgery', 'ICU'];
const STATUSES = ['active', 'inactive'];

const STATUS_COLORS = {
  active:     'badge-green',
  'on-leave': 'badge-yellow',
  inactive:   'badge-gray'
};

const VISIT_TYPE_COLORS = {
  consultation: { bg: 'bg-blue-50',   text: 'text-blue-700',   dot: 'bg-blue-500' },
  'follow-up':  { bg: 'bg-green-50',  text: 'text-green-700',  dot: 'bg-green-500' },
  emergency:    { bg: 'bg-red-50',    text: 'text-red-700',    dot: 'bg-red-500' },
  procedure:    { bg: 'bg-purple-50', text: 'text-purple-700', dot: 'bg-purple-500' },
  checkup:      { bg: 'bg-amber-50',  text: 'text-amber-700',  dot: 'bg-amber-500' },
};

const APPT_STATUS_COLORS = {
  completed:  'text-success-600 bg-success-50',
  scheduled:  'text-blue-600 bg-blue-50',
  cancelled:  'text-danger-600 bg-danger-50',
  'no-show':  'text-warning-600 bg-warning-50'
};

const PIE_PALETTE = ['#3b82f6','#22c55e','#ef4444','#8b5cf6','#f59e0b'];

const DAY_NAMES = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

// ── Helpers ───────────────────────────────────────────────────────────────────
const InfoRow = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-3">
    <div className="w-7 h-7 rounded-lg bg-primary-50 flex items-center justify-center flex-shrink-0 mt-0.5">
      <Icon className="w-3.5 h-3.5 text-primary-600" />
    </div>
    <div>
      <p className="text-xs text-neutral-400">{label}</p>
      <p className="text-sm font-medium text-neutral-800">{value || '—'}</p>
    </div>
  </div>
);

const VisitTypePill = ({ type }) => {
  const c = VISIT_TYPE_COLORS[type] || { bg: 'bg-neutral-50', text: 'text-neutral-600', dot: 'bg-neutral-400' };
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />
      {type}
    </span>
  );
};

// ── Patient Card (inside doctor detail panel) ─────────────────────────────────
const PatientCard = ({ p }) => {
  const age = p.date_of_birth ? differenceInYears(new Date(), new Date(p.date_of_birth)) : null;
  const isInpatient = p.visit_kind === 'inpatient';

  const los = isInpatient && p.admitted_at && p.discharged_at
    ? differenceInDays(new Date(p.discharged_at), new Date(p.admitted_at))
    : null;

  const apptStatusClass = APPT_STATUS_COLORS[p.appointment_status] || 'text-neutral-600 bg-neutral-50';

  return (
    <div className="border border-neutral-200 rounded-xl overflow-hidden hover:border-primary-300 transition-colors">
      <div className="flex items-start justify-between px-4 py-3 bg-neutral-50 border-b border-neutral-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-sm font-bold flex-shrink-0">
            {p.first_name?.charAt(0)}{p.last_name?.charAt(0)}
          </div>
          <div>
            <p className="text-sm font-bold text-neutral-900 leading-tight">{p.first_name} {p.last_name}</p>
            <p className="text-xs text-neutral-400 font-mono">{p.mrn}</p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full capitalize ${apptStatusClass}`}>
            {p.appointment_status}
          </span>
          <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
            isInpatient ? 'bg-blue-100 text-blue-700' : 'bg-neutral-100 text-neutral-600'
          }`}>
            {isInpatient ? 'Inpatient' : 'Outpatient'}
          </span>
        </div>
      </div>

      <div className="px-4 py-3 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <div className="text-center bg-neutral-50 rounded-lg p-2">
            <p className="text-xs text-neutral-400">Age</p>
            <p className="text-base font-bold text-neutral-900">{age ?? '—'}</p>
          </div>
          <div className="text-center bg-neutral-50 rounded-lg p-2">
            <p className="text-xs text-neutral-400">Gender</p>
            <p className="text-sm font-bold text-neutral-900">{p.gender || '—'}</p>
          </div>
          <div className="text-center bg-neutral-50 rounded-lg p-2">
            <p className="text-xs text-neutral-400">Status</p>
            <p className={`text-xs font-bold capitalize ${
              p.patient_status === 'critical' ? 'text-danger-600' :
              p.patient_status === 'active'   ? 'text-primary-600' :
              p.patient_status === 'stable'   ? 'text-success-600' : 'text-neutral-500'
            }`}>{p.patient_status}</p>
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs text-neutral-500 font-medium">Reason for Visit</span>
            <VisitTypePill type={p.visit_type} />
          </div>

          {!isInpatient && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-500">Visit Date &amp; Time</span>
              <span className="text-xs font-semibold text-neutral-800">
                {p.appointment_date
                  ? format(new Date(p.appointment_date + 'T00:00:00'), 'MMM dd, yyyy')
                  : '—'}
                {p.appointment_time ? ` · ${p.appointment_time?.slice(0, 5)}` : ''}
              </span>
            </div>
          )}

          {isInpatient && (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-500 flex items-center gap-1">
                  <ClipboardList className="w-3 h-3" /> Admitted
                </span>
                <span className="text-xs font-semibold text-neutral-800">
                  {p.admitted_at ? format(new Date(p.admitted_at), 'MMM dd, yyyy · HH:mm') : '—'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-500 flex items-center gap-1">
                  <ClipboardList className="w-3 h-3" /> Discharged
                </span>
                <span className={`text-xs font-semibold ${p.discharged_at ? 'text-neutral-800' : 'text-warning-600'}`}>
                  {p.discharged_at
                    ? format(new Date(p.discharged_at), 'MMM dd, yyyy · HH:mm')
                    : 'Still Admitted'}
                </span>
              </div>
              {los !== null && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-500">Length of Stay</span>
                  <span className="text-xs font-semibold text-neutral-800">{los} day{los !== 1 ? 's' : ''}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-500">Doctor Visit Date</span>
                <span className="text-xs font-semibold text-neutral-800">
                  {p.appointment_date
                    ? format(new Date(p.appointment_date + 'T00:00:00'), 'MMM dd, yyyy')
                    : '—'}
                  {p.appointment_time ? ` · ${p.appointment_time?.slice(0, 5)}` : ''}
                </span>
              </div>
            </>
          )}

          {p.wait_time_minutes > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-500 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Wait Time
              </span>
              <span className={`text-xs font-semibold ${
                p.wait_time_minutes >= 45 ? 'text-danger-600' :
                p.wait_time_minutes >= 20 ? 'text-warning-600' : 'text-success-600'
              }`}>{p.wait_time_minutes} min</span>
            </div>
          )}

          {p.date_of_birth && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-500">Date of Birth</span>
              <span className="text-xs font-semibold text-neutral-800">
                {format(new Date(p.date_of_birth), 'MMM dd, yyyy')}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Doctor Detail Side Panel ──────────────────────────────────────────────────
const DoctorDetail = ({ doctor, onClose }) => {
  const { data, loading } = useFetch(() => doctorsAPI.getOne(doctor.id), [doctor.id]);
  const [patientPage, setPatientPage] = useState(1);
  const PER_PAGE = 5;

  const visitBreakdown = data?.visitBreakdown || [];
  const allPatients   = data?.patients || [];
  const trend         = data?.trend || [];
  const schedule      = data?.schedule || [];
  const totalPages    = Math.ceil(allPatients.length / PER_PAGE);
  const patients      = allPatients.slice((patientPage - 1) * PER_PAGE, patientPage * PER_PAGE);

  const docStatusBg = {
    active:     'from-primary-600 to-primary-700',
    'on-leave': 'from-warning-500 to-warning-600',
    inactive:   'from-neutral-500 to-neutral-600'
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col animate-slide-in overflow-hidden">

        {/* Header */}
        <div className={`bg-gradient-to-r ${docStatusBg[doctor.status] || docStatusBg.active} px-6 py-5 flex items-start justify-between flex-shrink-0`}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <Stethoscope className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{doctor.name}</h2>
              <p className="text-white/80 text-sm">{doctor.specialization}</p>
              <p className="text-white/60 text-xs mt-0.5">{doctor.department} · {doctor.experience_years}y experience</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {loading && !data ? (
            <div className="p-5 space-y-4">
              {Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}
            </div>
          ) : (
            <>
              {/* Quick stats */}
              <div className="grid grid-cols-3 gap-0 border-b border-neutral-100">
                {[
                  { label: 'Patients Seen',  value: doctor.patients_seen  || 0 },
                  { label: 'Appointments',   value: doctor.total_appointments || 0 },
                  { label: 'Avg Wait',       value: doctor.avg_wait ? `${doctor.avg_wait}m` : '—' }
                ].map((s, i) => (
                  <div key={i} className={`p-4 text-center ${i < 2 ? 'border-r border-neutral-100' : ''}`}>
                    <p className="text-xs text-neutral-500">{s.label}</p>
                    <p className="text-2xl font-bold text-neutral-900 mt-0.5">{s.value}</p>
                  </div>
                ))}
              </div>

              <div className="p-5 space-y-5">
                {/* Contact info */}
                <div className="card p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-2">
                    <Award className="w-4 h-4 text-primary-500" /> Doctor Information
                  </h3>
                  <InfoRow icon={Phone} label="Phone" value={data?.phone || doctor.phone} />
                  <InfoRow icon={Mail}  label="Email" value={data?.email || doctor.email} />
                  <InfoRow icon={MapPin} label="Location" value={data?.location || doctor.department} />
                </div>

                {/* Weekly schedule */}
                {schedule.length > 0 && (
                  <div className="card p-4">
                    <h3 className="text-sm font-semibold text-neutral-700 mb-3 flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-primary-500" /> Weekly Schedule
                    </h3>
                    <div className="flex gap-1.5">
                      {schedule.map((s) => (
                        <div key={s.day_of_week}
                          className={`flex-1 text-center py-2 rounded-lg text-xs font-semibold ${
                            s.is_working
                              ? 'bg-success-50 text-success-700 border border-success-200'
                              : 'bg-neutral-100 text-neutral-400 border border-neutral-200'
                          }`}>
                          {DAY_NAMES[s.day_of_week]}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Visit type breakdown */}
                {visitBreakdown.length > 0 && (
                  <div className="card p-4">
                    <h3 className="text-sm font-semibold text-neutral-700 mb-4 flex items-center gap-2">
                      <Activity className="w-4 h-4 text-primary-500" /> Reasons Patients Visited
                    </h3>
                    <div className="flex gap-4 items-center">
                      <div className="flex-shrink-0">
                        <ResponsiveContainer width={130} height={130}>
                          <PieChart>
                            <Pie data={visitBreakdown} dataKey="count" nameKey="visit_type"
                              cx="50%" cy="50%" innerRadius={38} outerRadius={58}>
                              {visitBreakdown.map((_, i) => (
                                <Cell key={i} fill={PIE_PALETTE[i % PIE_PALETTE.length]} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(v, n) => [`${v} visits`, n]} />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="flex-1 space-y-2.5">
                        {visitBreakdown.map((v, i) => (
                          <div key={v.visit_type}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_PALETTE[i % PIE_PALETTE.length] }} />
                                <span className="capitalize font-medium text-neutral-700">{v.visit_type}</span>
                              </div>
                              <span className="font-bold text-neutral-900">{v.count}</span>
                            </div>
                            <div className="h-1.5 bg-neutral-100 rounded-full">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${Math.round(v.count / visitBreakdown.reduce((s, x) => s + parseInt(x.count), 0) * 100)}%`,
                                  background: PIE_PALETTE[i % PIE_PALETTE.length]
                                }}
                              />
                            </div>
                            {v.avg_wait && (
                              <p className="text-xs text-neutral-400 mt-0.5">Avg wait: {v.avg_wait}m</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 14-day trend */}
                {trend.length > 0 && (
                  <div className="card p-4">
                    <h3 className="text-sm font-semibold text-neutral-700 mb-3 flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-primary-500" /> Appointments — Last 14 Days
                    </h3>
                    <ResponsiveContainer width="100%" height={110}>
                      <BarChart data={trend} barSize={16}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                        <XAxis dataKey="date" tick={{ fontSize: 9 }}
                          tickFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM d')}
                          interval="preserveStartEnd" />
                        <YAxis tick={{ fontSize: 10 }} width={22} />
                        <Tooltip
                          formatter={(v, n) => [v, n]}
                          labelFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM dd, yyyy')}
                        />
                        <Bar dataKey="total"     fill="#e0e7ff" name="Total"     radius={[2,2,0,0]} />
                        <Bar dataKey="completed" fill="#22c55e" name="Completed" radius={[2,2,0,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Patient list */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-2">
                      <Users className="w-4 h-4 text-primary-500" />
                      Patient Records
                      <span className="text-xs font-normal text-neutral-400">({allPatients.length} total)</span>
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-neutral-500">
                      <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">Inpatient</span>
                      <span className="px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 font-medium">Outpatient</span>
                    </div>
                  </div>

                  {patients.length === 0 ? (
                    <div className="text-center py-8 text-neutral-400">
                      <Users className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">No patient records found</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {patients.map((p, i) => (
                        <PatientCard key={`${p.id}-${p.appointment_date}-${i}`} p={p} />
                      ))}
                    </div>
                  )}

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-4">
                      <span className="text-xs text-neutral-500">
                        Showing {((patientPage - 1) * PER_PAGE) + 1}–{Math.min(patientPage * PER_PAGE, allPatients.length)} of {allPatients.length}
                      </span>
                      <div className="flex gap-1.5">
                        <button onClick={() => setPatientPage(p => Math.max(1, p - 1))} disabled={patientPage === 1}
                          className="btn-secondary p-1.5 disabled:opacity-40">
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button onClick={() => setPatientPage(p => Math.min(totalPages, p + 1))} disabled={patientPage === totalPages}
                          className="btn-secondary p-1.5 disabled:opacity-40">
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Main Doctors Page ─────────────────────────────────────────────────────────
const Doctors = () => {
  const [filters, setFilters]     = useState({ search: '', department: '', status: '', date_from: '', date_to: '' });
  const [selectedDate, setSelectedDate] = useState('');
  const [selected, setSelected]   = useState(null);

  const { data: stats }                         = useFetch(() => doctorsAPI.getStats());
  const { data: doctorList, loading }           = useFetch(() => doctorsAPI.getAll(filters), [filters]);

  const handleFilter = (key, val) => setFilters(f => ({ ...f, [key]: val }));

  const handleDateSelect = (date) => {
    setSelectedDate(date);
    setFilters(f => ({ ...f, date_from: date, date_to: date }));
  };

  const clearDate = () => {
    setSelectedDate('');
    setFilters(f => ({ ...f, date_from: '', date_to: '' }));
  };

  const resetFilters = () => {
    setFilters({ search: '', department: '', status: '', date_from: '', date_to: '' });
    setSelectedDate('');
  };

  const today    = new Date().toISOString().split('T')[0];
  const isFuture = selectedDate && selectedDate > today;

  const doctors = (doctorList || []).filter(d =>
    !filters.search ||
    d.name.toLowerCase().includes(filters.search.toLowerCase()) ||
    d.specialization.toLowerCase().includes(filters.search.toLowerCase())
  );

  const statusColors = { active: 'bg-success-500', inactive: 'bg-neutral-400' };

  const dateLabel = selectedDate
    ? format(new Date(selectedDate + 'T00:00:00'), 'MMMM dd, yyyy')
    : 'All time';

  const renderPatientsSeen = (doc) => {
    if (isFuture) return <span className="text-xs font-medium text-blue-500 bg-blue-50 px-2 py-0.5 rounded-full">Pending</span>;
    return <span className="text-lg font-bold text-neutral-900">{parseInt(doc.patients_seen || 0).toLocaleString()}</span>;
  };

  const renderAppointments = (doc) => {
    if (isFuture) return <span className="text-xs text-blue-500">{parseInt(doc.total_appointments || 0).toLocaleString()} scheduled</span>;
    return <span className="text-sm text-neutral-700">{parseInt(doc.total_appointments || 0).toLocaleString()}</span>;
  };

  const renderAvgWait = (doc) => {
    if (isFuture)      return <span className="text-xs text-neutral-400">Pending</span>;
    if (!doc.avg_wait) return <span className="text-sm text-neutral-400">—</span>;
    return (
      <span className={`text-sm font-medium ${
        doc.avg_wait >= 40 ? 'text-danger-600' :
        doc.avg_wait >= 20 ? 'text-warning-600' : 'text-success-600'
      }`}>{doc.avg_wait}m</span>
    );
  };

  const totalPatientsSeen = doctors.reduce((s, d) => s + parseInt(d.patients_seen || 0), 0);

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard title="Total Doctors" value={stats?.summary?.total}
          icon={Stethoscope} color="primary" onClick={() => handleFilter('status', '')} />
        <StatCard title="Active Doctors" value={stats?.summary?.active}
          icon={UserCheck} color="success" subtitle="Click to filter"
          onClick={() => handleFilter('status', 'active')} />
        <StatCard
          title="Patients Seen"
          value={totalPatientsSeen.toLocaleString()}
          icon={Users} color="neutral"
          subtitle={dateLabel}
        />
      </div>

      {/* Date picker */}
      <div className="card">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-neutral-700">
            <CalendarDays className="w-4 h-4 text-primary-500" />
            <span>Filter by Date</span>
          </div>
          <div className="flex items-center gap-3 flex-1 flex-wrap">
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-neutral-500 whitespace-nowrap">Select Date</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => handleDateSelect(e.target.value)}
                className="input text-sm py-1.5 px-3 w-44"
              />
            </div>
            {selectedDate && (
              <button
                onClick={clearDate}
                className="flex items-center gap-1.5 text-xs text-neutral-500 hover:text-danger-600 transition-colors px-2 py-1 rounded-lg border border-neutral-200 hover:border-danger-200"
              >
                <X className="w-3.5 h-3.5" />
                Clear — show all time
              </button>
            )}
            {selectedDate && (
              <span className={`text-xs font-medium px-3 py-1.5 rounded-lg border ${
                isFuture
                  ? 'text-blue-600 bg-blue-50 border-blue-100'
                  : 'text-primary-600 bg-primary-50 border-primary-100'
              }`}>
                {isFuture ? '📅 Future date — showing scheduled appointments' : `Showing data for ${dateLabel}`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <FilterBar filters={filters} onReset={resetFilters}>
        <div className="flex-1">
          <input
            type="text"
            value={filters.search}
            onChange={(e) => handleFilter('search', e.target.value)}
            placeholder="Search by name or specialization..."
            className="input text-sm py-1.5 w-full"
          />
        </div>
        <div className="flex items-center gap-2 text-sm">
          <label className="text-neutral-500 text-xs font-medium whitespace-nowrap">Department</label>
          <select value={filters.department} onChange={(e) => handleFilter('department', e.target.value)} className="input text-sm py-1.5 pr-8">
            <option value="">All</option>
            {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <label className="text-neutral-500 text-xs font-medium whitespace-nowrap">Status</label>
          <select value={filters.status} onChange={(e) => handleFilter('status', e.target.value)} className="input text-sm py-1.5 pr-8">
            <option value="">All</option>
            {STATUSES.map(s => (
              <option key={s} value={s}>{s === 'on-leave' ? 'On Leave' : s.charAt(0).toUpperCase() + s.slice(1)}</option>
            ))}
          </select>
        </div>
      </FilterBar>

      {/* Doctors table */}
      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-neutral-900">Doctor Registry</h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              {selectedDate
                ? `Patients seen & appointments on ${dateLabel}`
                : 'All-time completed visits & appointment counts'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-neutral-500">{doctors.length} doctors</span>
            <span className="text-xs text-neutral-400 bg-neutral-50 px-2 py-1 rounded-lg border border-neutral-100">
              Click a row for full patient details
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b border-neutral-100">
              <tr>
                {['Doctor', 'Specialization', 'Department', 'Experience', 'Patients Seen', 'Appointments', 'Avg Wait', 'Status'].map(h => (
                  <th key={h} className="table-header text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-neutral-50">
                    {Array.from({ length: 8 }).map((_, j) => (
                      <td key={j} className="table-cell"><div className="skeleton h-4 rounded w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : doctors.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-neutral-400 text-sm">No doctors found</td>
                </tr>
              ) : (
                doctors.map((doc) => (
                  <tr
                    key={doc.id}
                    className={`table-row cursor-pointer select-none ${selected?.id === doc.id ? 'bg-primary-50' : ''}`}
                    onClick={() => setSelected(doc)}
                  >
                    <td className="table-cell">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 flex-shrink-0">
                          <Stethoscope className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-neutral-900 text-sm leading-tight">{doc.name}</p>
                          <p className="text-xs text-neutral-400">{doc.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-cell text-sm text-neutral-700">{doc.specialization}</td>
                    <td className="table-cell">
                      <span className="badge badge-blue">{doc.dept_code || doc.department || '—'}</span>
                    </td>
                    <td className="table-cell text-sm text-neutral-600">{doc.experience_years}y</td>

                    {/* Patients Seen */}
                    <td className="table-cell">{renderPatientsSeen(doc)}</td>

                    {/* Appointments */}
                    <td className="table-cell">{renderAppointments(doc)}</td>

                    {/* Avg Wait */}
                    <td className="table-cell">{renderAvgWait(doc)}</td>

                    {/* Status */}
                    <td className="table-cell">
                      <div className="flex items-center gap-1.5">
                        <div className={`w-2 h-2 rounded-full ${statusColors[doc.status] || 'bg-neutral-400'}`} />
                        <span className={`badge ${STATUS_COLORS[doc.status] || 'badge-gray'} capitalize`}>
                          {doc.status}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Specialization breakdown */}
      {stats?.bySpecialization?.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-4">Doctors by Specialization</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {stats.bySpecialization.map((s) => (
              <div key={s.specialization} className="p-4 bg-neutral-50 rounded-xl border border-neutral-100">
                <p className="text-xs font-semibold text-neutral-500 truncate">{s.specialization}</p>
                <p className="text-2xl font-bold text-neutral-900 mt-1">{s.count}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {selected && <DoctorDetail doctor={selected} onClose={() => setSelected(null)} />}
    </div>
  );
};

export default Doctors;
