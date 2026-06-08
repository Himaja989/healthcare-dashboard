import React from 'react';
import { Bed, Zap, Users, DoorOpen, AlertCircle, CheckCircle, Wrench, Activity } from 'lucide-react';
import {
  RadialBarChart, RadialBar, Cell, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import StatCard from '../components/UI/StatCard';
import { resourcesAPI } from '../services/api';
import useFetch from '../hooks/useFetch';

const typeIcons = { bed: Bed, equipment: Zap, staff: Users, room: DoorOpen };
const typeColors = { bed: 'primary', equipment: 'warning', staff: 'success', room: 'neutral' };
const COLORS = ['#3b82f6', '#22c55e', '#f59e0b', '#ef4444'];

const UtilBar = ({ value, label }) => {
  const color = value >= 90 ? 'bg-danger-500' : value >= 70 ? 'bg-warning-500' : 'bg-success-500';
  return (
    <div>
      <div className="flex justify-between text-xs mb-1.5">
        <span className="text-neutral-600">{label}</span>
        <span className={`font-semibold ${value >= 90 ? 'text-danger-600' : value >= 70 ? 'text-warning-600' : 'text-success-600'}`}>
          {value}%
        </span>
      </div>
      <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.min(100, value)}%` }} />
      </div>
    </div>
  );
};

const statusIcon = (s) => {
  if (s === 'operational') return <CheckCircle className="w-4 h-4 text-success-500" />;
  if (s === 'maintenance') return <Wrench className="w-4 h-4 text-warning-500" />;
  return <AlertCircle className="w-4 h-4 text-danger-500" />;
};

const Resources = () => {
  const [typeFilter, setTypeFilter] = React.useState('');
  const { data: summary } = useFetch(() => resourcesAPI.getSummary());
  const { data: resources, loading } = useFetch(
    () => resourcesAPI.getAll(typeFilter ? { type: typeFilter } : {}),
    [typeFilter]
  );

  const byType = summary?.byType || [];
  const topUtilized = summary?.topUtilized || [];

  const overallStats = {
    total: byType.reduce((s, r) => s + parseInt(r.total || 0), 0),
    available: byType.reduce((s, r) => s + parseInt(r.available || 0), 0),
    avgUtil: byType.length ? (byType.reduce((s, r) => s + parseFloat(r.avg_utilization || 0), 0) / byType.length).toFixed(1) : 0
  };

  const barData = (summary?.byDepartment || []).slice(0, 8).map(d => ({
    name: d.department?.split(' ')[0],
    utilization: parseFloat(d.avg_utilization)
  }));

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Resources" value={overallStats.total} icon={Activity} color="primary"
          subtitle="Click to show all" onClick={() => setTypeFilter('')} />
        {byType.map((t) => {
          const Icon = typeIcons[t.resource_type] || Bed;
          return (
            <StatCard
              key={t.resource_type}
              title={t.resource_type.charAt(0).toUpperCase() + t.resource_type.slice(1) + 's'}
              value={`${t.available}/${t.total}`}
              subtitle={`${t.avg_utilization}% utilized · click to filter`}
              icon={Icon}
              onClick={() => setTypeFilter(typeFilter === t.resource_type ? '' : t.resource_type)}
              color={typeColors[t.resource_type]}
            />
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Utilization by dept */}
        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-1">Utilization by Department</h3>
          <p className="text-xs text-neutral-500 mb-5">Average resource utilization %</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={barData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} tickFormatter={v => `${v}%`} />
              <YAxis type="category" dataKey="name" tick={{ fontSize: 11 }} width={70} />
              <Tooltip formatter={(v) => [`${v}%`, 'Utilization']} />
              <Bar dataKey="utilization" fill="#3b82f6" radius={[0, 3, 3, 0]}>
                {barData.map((entry, i) => (
                  <Cell key={i} fill={entry.utilization >= 90 ? '#ef4444' : entry.utilization >= 70 ? '#f59e0b' : '#3b82f6'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Top utilized resources */}
        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-5">Top Utilized Resources</h3>
          <div className="space-y-4">
            {topUtilized.map((r) => (
              <UtilBar key={r.name} label={r.name} value={parseFloat(r.utilization_rate)} />
            ))}
            {topUtilized.length === 0 && (
              <p className="text-sm text-neutral-400 text-center py-4">No data available</p>
            )}
          </div>
        </div>
      </div>

      {/* Resource table */}
      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-100">
          <h3 className="font-semibold text-neutral-900">All Resources</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b border-neutral-100">
              <tr>
                {['Resource', 'Type', 'Total', 'Available', 'In Use', 'Utilization', 'Status'].map(h => (
                  <th key={h} className="table-header text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-neutral-50">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="table-cell"><div className="skeleton h-4 rounded w-20" /></td>
                    ))}
                  </tr>
                ))
              ) : (resources || []).map((r) => {
                const util = parseFloat(r.utilization_rate);
                return (
                  <tr key={r.id} className="table-row">
                    <td className="table-cell font-medium text-neutral-900">{r.name}</td>
                    <td className="table-cell capitalize">
                      <span className={`badge badge-${typeColors[r.resource_type] === 'neutral' ? 'gray' : typeColors[r.resource_type] === 'primary' ? 'blue' : typeColors[r.resource_type] === 'success' ? 'green' : 'yellow'}`}>
                        {r.resource_type}
                      </span>
                    </td>
                    <td className="table-cell font-mono">{r.total_count}</td>
                    <td className="table-cell font-mono text-success-600">{r.available_count}</td>
                    <td className="table-cell font-mono text-neutral-600">{r.total_count - r.available_count}</td>
                    <td className="table-cell">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-neutral-100 rounded-full min-w-[60px]">
                          <div
                            className={`h-full rounded-full ${util >= 90 ? 'bg-danger-500' : util >= 70 ? 'bg-warning-500' : 'bg-success-500'}`}
                            style={{ width: `${Math.min(100, util)}%` }}
                          />
                        </div>
                        <span className={`text-xs font-medium min-w-[36px] ${util >= 90 ? 'text-danger-600' : util >= 70 ? 'text-warning-600' : 'text-success-600'}`}>
                          {util}%
                        </span>
                      </div>
                    </td>
                    <td className="table-cell">
                      <div className="flex items-center gap-1.5">
                        {statusIcon(r.status)}
                        <span className="text-xs capitalize text-neutral-600">{r.status}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Resources;
