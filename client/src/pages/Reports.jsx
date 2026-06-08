import React, { useState } from 'react';
import { Download, FileText, TrendingUp, Users, Calendar, Clock } from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { format, subDays } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import FilterBar, { FilterSelect, FilterDate } from '../components/UI/FilterBar';
import { reportsAPI } from '../services/api';
import useFetch from '../hooks/useFetch';

const DEPARTMENTS = ['', 'Emergency', 'Cardiology', 'Orthopedics', 'Neurology', 'Pediatrics', 'Oncology', 'General Surgery', 'ICU'];

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-neutral-200 rounded-xl shadow-lg p-3 text-xs">
      <p className="font-semibold mb-1 text-neutral-700">{label}</p>
      {payload.map((e, i) => <p key={i} style={{ color: e.color }}>{e.name}: <span className="font-medium">{e.value}</span></p>)}
    </div>
  );
};

const Reports = () => {
  const defaultFrom = format(subDays(new Date(), 29), 'yyyy-MM-dd');
  const defaultTo = format(new Date(), 'yyyy-MM-dd');
  const [filters, setFilters] = useState({ department: '', date_from: defaultFrom, date_to: defaultTo });

  const { data: flow, loading } = useFetch(
    () => reportsAPI.getFlow(filters),
    [filters]
  );

  const handleFilter = (key, val) => setFilters(f => ({ ...f, [key]: val }));
  const resetFilters = () => setFilters({ department: '', date_from: defaultFrom, date_to: defaultTo });

  // CSV Export
  const exportCSV = () => {
    if (!flow?.daily?.length) return;
    const headers = ['Date', 'Admissions', 'Discharges', 'Visits', 'Avg Wait (min)', 'Occupancy %', 'Emergencies'];
    const rows = flow.daily.map(r => [
      r.date, r.admissions, r.discharges, r.visits, r.avg_wait, r.occupancy, r.emergencies
    ]);
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `healthcare_report_${filters.date_from}_to_${filters.date_to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Summary KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Admissions"
          value={flow?.summary?.total_admissions?.toLocaleString()}
          subtitle={`${flow?.summary?.total_discharges?.toLocaleString() || 0} discharges`}
          icon={Users} color="primary"
          loading={loading}
          onClick={() => document.getElementById('flow-chart')?.scrollIntoView({ behavior: 'smooth' })}
        />
        <StatCard
          title="Total Visits"
          value={flow?.summary?.total_visits?.toLocaleString()}
          subtitle={`${flow?.summary?.total_emergencies?.toLocaleString() || 0} emergencies`}
          icon={Calendar} color="success"
          loading={loading}
          onClick={() => document.getElementById('emergency-chart')?.scrollIntoView({ behavior: 'smooth' })}
        />
        <StatCard
          title="Avg Wait Time"
          value={flow?.summary?.avg_wait ? `${flow.summary.avg_wait}m` : '—'}
          subtitle="Click to see occupancy chart"
          icon={Clock} color="warning"
          loading={loading}
          onClick={() => document.getElementById('occ-chart')?.scrollIntoView({ behavior: 'smooth' })}
        />
        <StatCard
          title="Avg Occupancy"
          value={flow?.summary?.avg_occupancy ? `${flow.summary.avg_occupancy}%` : '—'}
          icon={TrendingUp} color="neutral"
          loading={loading}
        />
      </div>

      {/* Filters + Export */}
      <div className="card">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-neutral-600">
            <FileText className="w-4 h-4" />
            <span>Report Filters</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <FilterDate label="From" value={filters.date_from} onChange={(v) => handleFilter('date_from', v)} />
            <FilterDate label="To" value={filters.date_to} onChange={(v) => handleFilter('date_to', v)} />
            <FilterSelect
              label="Department" value={filters.department}
              onChange={(v) => handleFilter('department', v)}
              options={DEPARTMENTS.slice(1)}
            />
          </div>
          <button onClick={exportCSV} className="btn-primary ml-auto gap-2">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Charts */}
      <div id="flow-chart" className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-1">Admissions & Discharges</h3>
          <p className="text-xs text-neutral-500 mb-5">Daily patient flow over selected period</p>
          {loading ? (
            <div className="skeleton h-56 rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={flow?.daily || []}>
                <defs>
                  <linearGradient id="admG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="disG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM d')} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend iconSize={8} />
                <Area type="monotone" dataKey="admissions" stroke="#3b82f6" strokeWidth={2} fill="url(#admG)" name="Admissions" />
                <Area type="monotone" dataKey="discharges" stroke="#22c55e" strokeWidth={2} fill="url(#disG)" name="Discharges" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div id="occ-chart" className="card">
          <h3 className="font-semibold text-neutral-900 mb-1">Occupancy & Wait Time</h3>
          <p className="text-xs text-neutral-500 mb-5">Daily operational metrics</p>
          {loading ? (
            <div className="skeleton h-56 rounded-xl" />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={flow?.daily || []}>
                <defs>
                  <linearGradient id="occG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="waitG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM d')} interval="preserveStartEnd" />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend iconSize={8} />
                <Area type="monotone" dataKey="occupancy" stroke="#8b5cf6" strokeWidth={2} fill="url(#occG)" name="Occupancy %" />
                <Area type="monotone" dataKey="avg_wait" stroke="#f59e0b" strokeWidth={2} fill="url(#waitG)" name="Avg Wait (min)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Emergency cases bar */}
      <div id="emergency-chart" className="card">
        <h3 className="font-semibold text-neutral-900 mb-1">Emergency Cases</h3>
        <p className="text-xs text-neutral-500 mb-5">Daily emergency volume</p>
        {loading ? (
          <div className="skeleton h-40 rounded-xl" />
        ) : (
          <ResponsiveContainer width="100%" height={160}>
            <BarChart data={flow?.daily || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={(d) => format(new Date(d + 'T00:00:00'), 'MMM d')} interval="preserveStartEnd" />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="emergencies" fill="#ef4444" name="Emergencies" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Department breakdown table */}
      {flow?.byDepartment?.length > 0 && (
        <div className="card p-0 overflow-hidden">
          <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
            <h3 className="font-semibold text-neutral-900">Department Breakdown</h3>
            <span className="text-xs text-neutral-500">{filters.date_from} → {filters.date_to}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-50 border-b border-neutral-100">
                <tr>
                  {['Department', 'Admissions', 'Total Visits', 'Avg Wait', 'Avg Occupancy'].map(h => (
                    <th key={h} className="table-header text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {flow.byDepartment.map((d, i) => (
                  <tr key={i} className="table-row">
                    <td className="table-cell font-medium text-neutral-900">{d.department}</td>
                    <td className="table-cell">{d.admissions?.toLocaleString()}</td>
                    <td className="table-cell">{d.visits?.toLocaleString()}</td>
                    <td className="table-cell">{d.avg_wait ? `${d.avg_wait}m` : '—'}</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-neutral-100 rounded-full min-w-[60px]">
                          <div
                            className={`h-full rounded-full ${
                              parseFloat(d.avg_occupancy) >= 90 ? 'bg-danger-500' :
                              parseFloat(d.avg_occupancy) >= 70 ? 'bg-warning-500' : 'bg-success-500'
                            }`}
                            style={{ width: `${Math.min(100, parseFloat(d.avg_occupancy))}%` }}
                          />
                        </div>
                        <span className="text-xs font-medium">{d.avg_occupancy}%</span>
                      </div>
                    </td>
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

export default Reports;
