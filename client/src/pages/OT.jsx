import React, { useState } from 'react';
import {
  Scissors, Calendar, Clock, CheckCircle, X, Plus, AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import FilterBar, { FilterSelect } from '../components/UI/FilterBar';
import useFetch from '../hooks/useFetch';

function authHeader() { const t = localStorage.getItem('token'); return t ? { Authorization: `Bearer ${t}` } : {}; }
const json = r => r.json();
const otAPI = {
  getStats:     ()  => fetch('/api/ot/stats', { headers: authHeader() }).then(json),
  getSchedules: (p) => fetch(`/api/ot/schedules?${new URLSearchParams(p)}`, { headers: authHeader() }).then(json),
  getRooms:     ()  => fetch('/api/ot/rooms', { headers: authHeader() }).then(json),
  create:       (d) => fetch('/api/ot/schedules', { method:'POST', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify(d) }).then(json),
  updateStatus: (id,s)=> fetch(`/api/ot/schedules/${id}/status`, { method:'PATCH', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify({status:s}) }).then(json),
  patients:     ()  => fetch('/api/patients?limit=200', { headers: authHeader() }).then(json),
  doctors:      ()  => fetch('/api/doctors?limit=100', { headers: authHeader() }).then(json),
};

const statusColors = {
  scheduled:   { bg:'bg-blue-50',   text:'text-blue-700',   dot:'bg-blue-500'   },
  'in-progress':{ bg:'bg-yellow-50',text:'text-yellow-700', dot:'bg-yellow-500' },
  completed:   { bg:'bg-green-50',  text:'text-green-700',  dot:'bg-green-500'  },
  cancelled:   { bg:'bg-gray-100',  text:'text-gray-500',   dot:'bg-gray-400'   },
  postponed:   { bg:'bg-orange-50', text:'text-orange-700', dot:'bg-orange-500' },
};

const statusBadge = (s) => {
  const c = statusColors[s] || statusColors.scheduled;
  return <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
    <span className={`w-1.5 h-1.5 rounded-full ${c.dot}`} />{s?.replace('-',' ')}
  </span>;
};

// ── Schedule Surgery Modal ────────────────────────────────────
const ScheduleModal = ({ onClose, onSuccess }) => {
  const [form, setForm] = useState({
    patient_id:'', doctor_id:'', room_id:'',
    procedure_name:'', scheduled_date:'', scheduled_time:'',
    duration_minutes: 90, anesthesia_type: 'General', notes:''
  });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors]   = useState([]);
  const [rooms, setRooms]       = useState([]);

  React.useEffect(() => {
    otAPI.patients().then(r => setPatients(r.data?.data || r.data || []));
    otAPI.doctors().then(r  => setDoctors(Array.isArray(r.data) ? r.data : []));
    otAPI.getRooms().then(r => setRooms(r.data || []));
  }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.patient_id || !form.procedure_name || !form.scheduled_date || !form.scheduled_time) {
      setError('Patient, procedure name, date and time are required.');
      return;
    }
    setSaving(true);
    try {
      await otAPI.create(form);
      onSuccess(); onClose();
    } catch { setError('Failed to schedule surgery.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0">
          <h2 className="text-base font-bold text-neutral-900 flex items-center gap-2">
            <Scissors className="w-4 h-4 text-primary-600" /> Schedule Surgery
          </h2>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500"><X className="w-3.5 h-3.5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-neutral-500 mb-1">Procedure Name *</label>
              <input className="input w-full" placeholder="e.g. Appendectomy" value={form.procedure_name}
                onChange={e => set('procedure_name', e.target.value)} required />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-neutral-500 mb-1">Patient *</label>
              <select className="input w-full" value={form.patient_id} onChange={e => set('patient_id', e.target.value)} required>
                <option value="">Select patient</option>
                {patients.map(p => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} — {p.mrn}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Surgeon</label>
              <select className="input w-full" value={form.doctor_id} onChange={e => set('doctor_id', e.target.value)}>
                <option value="">Select surgeon</option>
                {doctors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">OT Room</label>
              <select className="input w-full" value={form.room_id} onChange={e => set('room_id', e.target.value)}>
                <option value="">Select room</option>
                {rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Date *</label>
              <input type="date" className="input w-full" value={form.scheduled_date}
                onChange={e => set('scheduled_date', e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Time *</label>
              <input type="time" className="input w-full" value={form.scheduled_time}
                onChange={e => set('scheduled_time', e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Duration (min)</label>
              <input type="number" className="input w-full" min="15" step="15" value={form.duration_minutes}
                onChange={e => set('duration_minutes', parseInt(e.target.value))} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Anesthesia Type</label>
              <select className="input w-full" value={form.anesthesia_type} onChange={e => set('anesthesia_type', e.target.value)}>
                <option>General</option><option>Spinal</option><option>Epidural</option><option>Local</option><option>Regional</option>
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-neutral-500 mb-1">Notes</label>
              <textarea className="input w-full h-16 resize-none" placeholder="Pre-op notes, special equipment..."
                value={form.notes} onChange={e => set('notes', e.target.value)} />
            </div>
          </div>
        </form>
        <div className="px-6 py-4 border-t flex justify-end gap-3 flex-shrink-0">
          <button type="button" onClick={onClose} className="px-5 py-2 rounded-lg border text-sm font-medium text-neutral-700">Cancel</button>
          <button onClick={handleSubmit} disabled={saving}
            className="px-6 py-2 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-60 flex items-center gap-2">
            {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Scissors className="w-4 h-4" />}
            Schedule
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Main ──────────────────────────────────────────────────────
const OT = () => {
  const [filters, setFilters]   = useState({ status: '', date: '' });
  const [page, setPage]         = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey(k => k + 1);

  const statsResult = useFetch(() => otAPI.getStats().then(r => ({ data: r.data })), [refreshKey]);
  const schedsResult = useFetch(
    () => otAPI.getSchedules({ ...filters, page, limit: 20 }).then(r => ({ data: r.data })),
    [filters, page, refreshKey]
  );

  const stats      = statsResult.data?.summary;
  const todayList  = statsResult.data?.today || [];
  const schedules  = schedsResult.data?.data || [];
  const pagination = schedsResult.data?.pagination;

  const handleStatusChange = async (id, status) => {
    await otAPI.updateStatus(id, status);
    refresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Surgeries" value={stats?.total       || 0} icon={Scissors}   color="primary" />
        <StatCard title="Today"           value={stats?.today       || 0} icon={Calendar}   color="warning" subtitle="Scheduled for today" />
        <StatCard title="In Progress"     value={stats?.in_progress || 0} icon={AlertCircle}color="danger"  />
        <StatCard title="Completed"       value={stats?.completed   || 0} icon={CheckCircle}color="success" />
      </div>

      {/* Today's OT Schedule */}
      {todayList.length > 0 && (
        <div className="card p-0 overflow-hidden">
          <div className="px-6 py-4 border-b bg-gradient-to-r from-blue-50 to-indigo-50">
            <h3 className="font-semibold text-neutral-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600" /> Today's OT Schedule — {format(new Date(), 'MMM dd, yyyy')}
            </h3>
          </div>
          <div className="divide-y divide-neutral-100">
            {todayList.map(s => (
              <div key={s.id} className="px-6 py-3 flex items-center gap-4">
                <div className="w-16 text-center">
                  <p className="text-sm font-bold text-neutral-900">{String(s.scheduled_time).slice(0,5)}</p>
                  <p className="text-xs text-neutral-400">{s.duration_minutes}min</p>
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-neutral-900 text-sm">{s.procedure_name}</p>
                  <p className="text-xs text-neutral-500">{s.patient_name} · Dr. {s.surgeon_name} · {s.room_name}</p>
                </div>
                <div>{statusBadge(s.status)}</div>
                {s.status === 'scheduled' && (
                  <button onClick={() => handleStatusChange(s.id, 'in-progress')}
                    className="px-3 py-1 bg-yellow-50 text-yellow-700 text-xs font-semibold rounded-lg hover:bg-yellow-100 border border-yellow-200">
                    Start
                  </button>
                )}
                {s.status === 'in-progress' && (
                  <button onClick={() => handleStatusChange(s.id, 'completed')}
                    className="px-3 py-1 bg-green-50 text-green-700 text-xs font-semibold rounded-lg hover:bg-green-100 border border-green-200">
                    Complete
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* All Schedules */}
      <FilterBar filters={filters} onReset={() => { setFilters({ status:'', date:'' }); setPage(1); }}>
        <FilterSelect label="Status" value={filters.status}
          onChange={v => { setFilters(f => ({...f, status:v})); setPage(1); }}
          options={['scheduled','in-progress','completed','cancelled','postponed'].map(s => ({ value:s, label:s.replace('-',' ') }))} />
        <div>
          <label className="block text-xs font-medium text-neutral-500 mb-1">Date</label>
          <input type="date" className="input text-sm py-1.5" value={filters.date}
            onChange={e => { setFilters(f => ({...f, date:e.target.value})); setPage(1); }} />
        </div>
      </FilterBar>

      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h3 className="font-semibold text-neutral-900">Surgery Schedule</h3>
          <div className="flex items-center gap-3">
            <span className="text-sm text-neutral-500">{pagination?.total || 0} records</span>
            <button onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700">
              <Plus className="w-4 h-4" /> Schedule Surgery
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b">
              <tr>{['Procedure','Patient','Surgeon','Room','Date & Time','Duration','Anesthesia','Status','Action'].map(h => (
                <th key={h} className="table-header text-left">{h}</th>
              ))}</tr>
            </thead>
            <tbody>
              {schedsResult.loading ? Array.from({length:8}).map((_,i) => (
                <tr key={i} className="border-b"><td colSpan={9} className="table-cell"><div className="skeleton h-4 rounded w-full" /></td></tr>
              )) : schedules.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-12 text-neutral-400 text-sm">No surgeries found</td></tr>
              ) : schedules.map(s => (
                <tr key={s.id} className="table-row">
                  <td className="table-cell font-medium text-neutral-900">{s.procedure_name}</td>
                  <td className="table-cell">
                    <p className="text-sm text-neutral-800">{s.patient_name}</p>
                    <p className="text-xs text-neutral-400">{s.mrn}</p>
                  </td>
                  <td className="table-cell text-sm text-neutral-600">{s.surgeon_name || '—'}</td>
                  <td className="table-cell text-sm text-neutral-600">{s.room_name || '—'}</td>
                  <td className="table-cell text-xs text-neutral-600">
                    <p>{format(new Date(s.scheduled_date), 'MMM dd, yyyy')}</p>
                    <p>{String(s.scheduled_time).slice(0,5)}</p>
                  </td>
                  <td className="table-cell text-sm text-neutral-600">{s.duration_minutes} min</td>
                  <td className="table-cell text-sm text-neutral-600">{s.anesthesia_type}</td>
                  <td className="table-cell">{statusBadge(s.status)}</td>
                  <td className="table-cell">
                    {s.status === 'scheduled' && (
                      <div className="flex gap-1">
                        <button onClick={() => handleStatusChange(s.id,'in-progress')}
                          className="px-2 py-1 bg-yellow-50 text-yellow-700 text-xs font-medium rounded border border-yellow-200 hover:bg-yellow-100">Start</button>
                        <button onClick={() => handleStatusChange(s.id,'cancelled')}
                          className="px-2 py-1 bg-red-50 text-red-600 text-xs font-medium rounded border border-red-200 hover:bg-red-100">Cancel</button>
                      </div>
                    )}
                    {s.status === 'in-progress' && (
                      <button onClick={() => handleStatusChange(s.id,'completed')}
                        className="px-2 py-1 bg-green-50 text-green-700 text-xs font-medium rounded border border-green-200 hover:bg-green-100">Complete</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pagination?.pages > 1 && (
          <div className="px-6 py-4 border-t flex items-center justify-between">
            <p className="text-sm text-neutral-500">Page {pagination.page} of {pagination.pages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={pagination.page===1} className="btn-secondary p-1.5 disabled:opacity-40"><svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M15 18l-6-6 6-6"/></svg></button>
              <button onClick={() => setPage(p => Math.min(pagination.pages,p+1))} disabled={pagination.page===pagination.pages} className="btn-secondary p-1.5 disabled:opacity-40"><svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg></button>
            </div>
          </div>
        )}
      </div>

      {showCreate && <ScheduleModal onClose={() => setShowCreate(false)} onSuccess={refresh} />}
    </div>
  );
};

export default OT;
