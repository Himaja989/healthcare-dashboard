import React, { useState } from 'react';
import { Calendar, CheckCircle, XCircle, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, LineChart, Line
} from 'recharts';
import { format, subDays } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import FilterBar, { FilterSelect, FilterDate } from '../components/UI/FilterBar';
import { appointmentsAPI } from '../services/api';
import useFetch from '../hooks/useFetch';

const DEPARTMENTS = ['Emergency', 'Cardiology', 'Orthopedics', 'Neurology', 'Pediatrics', 'Oncology', 'General Surgery', 'ICU'];
const VISIT_TYPES = ['consultation', 'follow-up', 'emergency', 'procedure', 'checkup'];
const STATUSES = ['scheduled', 'completed', 'cancelled', 'no-show'];

const statusBadge = (s) => {
  const map = { scheduled: 'badge-blue', completed: 'badge-green', cancelled: 'badge-red', 'no-show': 'badge-yellow' };
  return <span className={`badge ${map[s] || 'badge-gray'} capitalize`}>{s}</span>;
};

const visitBadge = (t) => {
  const map = { emergency: 'badge-red', procedure: 'badge-yellow', consultation: 'badge-blue', 'follow-up': 'badge-green', checkup: 'badge-gray' };
  return <span className={`badge ${map[t] || 'badge-gray'} capitalize`}>{t}</span>;
};

const Appointments = () => {
  const defaultFrom = format(subDays(new Date(), 7), 'yyyy-MM-dd');
  const defaultTo = format(new Date(), 'yyyy-MM-dd');
  const [filters, setFilters] = useState({ department: '', status: '', visit_type: '', date_from: defaultFrom, date_to: defaultTo });
  const [page, setPage] = useState(1);

  const { data: stats } = useFetch(() => appointmentsAPI.getStats({ date_from: filters.date_from, date_to: filters.date_to }), [filters.date_from, filters.date_to]);
  const { data, loading } = useFetch(() => appointmentsAPI.getAll({ ...filters, page, limit: 15 }), [filters, page]);

  const handleFilter = (key, val) => { setFilters(f => ({ ...f, [key]: val })); setPage(1); };
  const resetFilters = () => { setFilters({ department: '', status: '', visit_type: '', date_from: defaultFrom, date_to: defaultTo }); setPage(1); };

  const appointments = data?.data || [];
  const pagination = data?.pagination;

  const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-white border border-neutral-200 rounded-lg shadow-lg p-3 text-xs">
        <p className="font-semibold mb-1">{label}</p>
        {payload.map((e, i) => <p key={i} style={{ color: e.color }}>{e.name}: {e.value}</p>)}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total (Period)" value={stats?.summary?.total} icon={Calendar} color="primary"
          subtitle="Click to show all" onClick={() => handleFilter('status', '')} />
        <StatCard title="Completed" value={stats?.summary?.completed} icon={CheckCircle} color="success"
          subtitle="Click to filter" onClick={() => handleFilter('status', 'completed')} />
        <StatCard title="Cancelled" value={stats?.summary?.cancelled} icon={XCircle} color="danger"
          subtitle="Click to filter" onClick={() => handleFilter('status', 'cancelled')} />
        <StatCard title="Avg Wait Time" value={stats?.summary?.avg_wait_time ? `${stats.summary.avg_wait_time}m` : '—'} icon={Clock} color="warning"
          subtitle={`${stats?.summary?.no_show || 0} no-shows`} onClick={() => handleFilter('status', 'no-show')} />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-1">Daily Volume</h3>
          <p className="text-xs text-neutral-500 mb-5">Appointments per day</p>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={stats?.byDay || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM d')} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend iconSize={8} />
              <Bar dataKey="completed" fill="#22c55e" name="Completed" radius={[3, 3, 0, 0]} stackId="a" />
              <Bar dataKey="cancelled" fill="#ef4444" name="Cancelled" radius={[3, 3, 0, 0]} stackId="a" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-1">Wait Time Trend</h3>
          <p className="text-xs text-neutral-500 mb-5">Avg wait minutes per day</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={stats?.byDay || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM d')} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Line type="monotone" dataKey="avg_wait" stroke="#f59e0b" strokeWidth={2} dot={false} name="Avg Wait (min)" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filters */}
      <FilterBar filters={filters} onReset={resetFilters}>
        <FilterDate label="From" value={filters.date_from} onChange={(v) => handleFilter('date_from', v)} />
        <FilterDate label="To" value={filters.date_to} onChange={(v) => handleFilter('date_to', v)} />
        <FilterSelect label="Dept" value={filters.department} onChange={(v) => handleFilter('department', v)} options={DEPARTMENTS} />
        <FilterSelect label="Status" value={filters.status} onChange={(v) => handleFilter('status', v)} options={STATUSES.map(s => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />
        <FilterSelect label="Type" value={filters.visit_type} onChange={(v) => handleFilter('visit_type', v)} options={VISIT_TYPES.map(s => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />
      </FilterBar>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
          <h3 className="font-semibold text-neutral-900">Appointments</h3>
          <span className="text-sm text-neutral-500">{pagination?.total?.toLocaleString() || 0} records</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b border-neutral-100">
              <tr>
                {['Date', 'Time', 'Patient', 'Doctor', 'Department', 'Type', 'Status', 'Wait'].map(h => (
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
              ) : appointments.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-neutral-400 text-sm">No appointments found</td></tr>
              ) : (
                appointments.map((a) => (
                  <tr key={a.id} className="table-row">
                    <td className="table-cell text-xs text-neutral-600">
                      {format(new Date(a.appointment_date), 'MMM dd, yyyy')}
                    </td>
                    <td className="table-cell font-mono text-xs text-neutral-600">
                      {a.appointment_time?.slice(0, 5)}
                    </td>
                    <td className="table-cell font-medium text-neutral-900 text-xs">
                      <div>{a.patient_name}</div>
                      <div className="text-neutral-400 font-normal">{a.mrn}</div>
                    </td>
                    <td className="table-cell text-xs text-neutral-600">{a.doctor_name}</td>
                    <td className="table-cell"><span className="badge badge-blue text-xs">{a.department}</span></td>
                    <td className="table-cell">{visitBadge(a.visit_type)}</td>
                    <td className="table-cell">{statusBadge(a.status)}</td>
                    <td className="table-cell text-xs text-neutral-600">
                      {a.wait_time_minutes > 0 ? `${a.wait_time_minutes}m` : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {pagination && pagination.pages > 1 && (
          <div className="px-6 py-4 border-t border-neutral-100 flex items-center justify-between">
            <p className="text-sm text-neutral-500">Page {pagination.page} of {pagination.pages}</p>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={pagination.page === 1} className="btn-secondary p-1.5 disabled:opacity-40">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={pagination.page === pagination.pages} className="btn-secondary p-1.5 disabled:opacity-40">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* By department table */}
      {stats?.byDepartment?.length > 0 && (
        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-4">By Department</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr>
                  {['Department', 'Total', 'Completed', 'Avg Wait'].map(h => (
                    <th key={h} className="table-header text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats.byDepartment.map((d) => (
                  <tr key={d.department} className="table-row">
                    <td className="table-cell font-medium">{d.department}</td>
                    <td className="table-cell">{d.total}</td>
                    <td className="table-cell">{d.completed}</td>
                    <td className="table-cell">{d.avg_wait ? `${d.avg_wait}m` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Appointments;
