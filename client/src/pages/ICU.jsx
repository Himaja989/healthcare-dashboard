import React, { useState } from 'react';
import {
  Activity, BedDouble, AlertTriangle, CheckCircle, X, Wind, Monitor
} from 'lucide-react';
import { format, differenceInHours } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import useFetch from '../hooks/useFetch';

function authHeader() { const t = localStorage.getItem('token'); return t ? { Authorization: `Bearer ${t}` } : {}; }
const json = r => r.json();
const icuAPI = {
  getBeds:    (p) => fetch(`/api/icu?${new URLSearchParams(p||{})}`, { headers: authHeader() }).then(json),
  getStats:   ()  => fetch('/api/icu/stats', { headers: authHeader() }).then(json),
  releaseBed: (id)=> fetch(`/api/icu/${id}/release`, { method:'POST', headers: authHeader() }).then(json),
  updateStatus:(id,s)=> fetch(`/api/icu/${id}/status`, { method:'PATCH', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify({status:s}) }).then(json),
  patients:   ()  => fetch('/api/patients?limit=200', { headers: authHeader() }).then(json),
  assignBed:  (id,d)=> fetch(`/api/icu/${id}/assign`, { method:'POST', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify(d) }).then(json),
};

const statusColors = {
  available:   { bg: 'bg-green-50',  border: 'border-green-200', dot: 'bg-green-500',  text: 'text-green-700'  },
  occupied:    { bg: 'bg-blue-50',   border: 'border-blue-300',  dot: 'bg-blue-500',   text: 'text-blue-700'   },
  maintenance: { bg: 'bg-gray-100',  border: 'border-gray-300',  dot: 'bg-gray-400',   text: 'text-gray-500'   },
  reserved:    { bg: 'bg-yellow-50', border: 'border-yellow-300',dot: 'bg-yellow-500', text: 'text-yellow-700' },
};

// ── Assign Bed Modal ──────────────────────────────────────────
const AssignModal = ({ bed, onClose, onSuccess }) => {
  const [patientId, setPatientId] = useState('');
  const [notes, setNotes]         = useState('');
  const [saving, setSaving]       = useState(false);
  const [patients, setPatients]   = useState([]);

  React.useEffect(() => {
    icuAPI.patients().then(r => {
      const list = (r.data?.data || r.data || []).filter(p => p.admitted_at && !p.discharged_at);
      setPatients(list);
    });
  }, []);

  const handleSave = async () => {
    if (!patientId) return;
    setSaving(true);
    try { await icuAPI.assignBed(bed.id, { patient_id: patientId, notes }); onSuccess(); onClose(); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-fade-in">
        <h3 className="font-bold text-neutral-900 mb-1">Assign Patient to {bed.bed_number}</h3>
        <p className="text-sm text-neutral-500 mb-4">Ward: {bed.ward}</p>
        <div className="space-y-3 mb-4">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Patient (admitted inpatients only)</label>
            <select className="input w-full" value={patientId} onChange={e => setPatientId(e.target.value)}>
              <option value="">Select patient</option>
              {patients.map(p => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} — {p.mrn}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Notes</label>
            <textarea className="input w-full h-16 resize-none" placeholder="Clinical notes..."
              value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border text-sm font-medium text-neutral-700">Cancel</button>
          <button onClick={handleSave} disabled={saving || !patientId}
            className="flex-1 px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-semibold disabled:opacity-60">
            {saving ? 'Assigning...' : 'Assign'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Bed Card ──────────────────────────────────────────────────
const BedCard = ({ bed, onAssign, onRelease, onMaintenance }) => {
  const colors = statusColors[bed.status] || statusColors.available;
  const hoursInIcu = bed.admitted_at ? differenceInHours(new Date(), new Date(bed.admitted_at)) : null;

  return (
    <div className={`rounded-xl border-2 p-4 transition-all ${colors.bg} ${colors.border}`}>
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="font-bold text-neutral-900 text-sm">{bed.bed_number}</p>
          <p className="text-xs text-neutral-500">{bed.ward}</p>
        </div>
        <div className="flex items-center gap-1">
          {bed.ventilator && <div title="Ventilator" className="w-5 h-5 rounded bg-blue-100 flex items-center justify-center"><Wind className="w-3 h-3 text-blue-600" /></div>}
          {bed.monitor    && <div title="Monitor"    className="w-5 h-5 rounded bg-green-100 flex items-center justify-center"><Monitor className="w-3 h-3 text-green-600" /></div>}
          <div className={`w-2 h-2 rounded-full ${colors.dot} ml-1`} />
        </div>
      </div>

      {bed.status === 'occupied' && bed.patient_name ? (
        <div className="mt-2">
          <p className="text-xs font-semibold text-neutral-800 truncate">{bed.patient_name}</p>
          <p className="text-xs text-neutral-500">{bed.mrn}</p>
          {bed.patient_status === 'critical' && (
            <span className="inline-flex items-center gap-0.5 text-xs text-red-600 mt-0.5">
              <AlertTriangle className="w-3 h-3" /> Critical
            </span>
          )}
          {hoursInIcu !== null && (
            <p className="text-xs text-neutral-400 mt-1">
              {hoursInIcu < 24 ? `${hoursInIcu}h` : `${Math.floor(hoursInIcu/24)}d ${hoursInIcu%24}h`} in ICU
            </p>
          )}
          <button onClick={() => onRelease(bed.id)}
            className="mt-2 w-full px-2 py-1 bg-white border border-neutral-200 text-neutral-600 text-xs font-medium rounded-lg hover:bg-neutral-50 transition-colors">
            Release Bed
          </button>
        </div>
      ) : bed.status === 'available' ? (
        <button onClick={() => onAssign(bed)}
          className="mt-3 w-full px-2 py-1.5 bg-white border border-green-300 text-green-700 text-xs font-semibold rounded-lg hover:bg-green-50 transition-colors">
          Assign Patient
        </button>
      ) : bed.status === 'maintenance' ? (
        <p className="text-xs text-neutral-400 mt-2">Under maintenance</p>
      ) : null}
    </div>
  );
};

// ── Main ──────────────────────────────────────────────────────
const ICU = () => {
  const [ward, setWard]             = useState('');
  const [assignBed, setAssignBed]   = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey(k => k + 1);

  const statsResult = useFetch(() => icuAPI.getStats().then(r => ({ data: r.data })), [refreshKey]);
  const bedsResult  = useFetch(() => icuAPI.getBeds({ ward }).then(r => ({ data: r.data })), [ward, refreshKey]);

  const stats = statsResult.data?.summary;
  const wards = statsResult.data?.byWard || [];
  const beds  = bedsResult.data || [];

  // Group beds by ward
  const grouped = beds.reduce((acc, b) => {
    if (!acc[b.ward]) acc[b.ward] = [];
    acc[b.ward].push(b);
    return acc;
  }, {});

  const handleRelease = async (id) => {
    if (!window.confirm('Release this bed? The patient will be removed from ICU.')) return;
    await icuAPI.releaseBed(id);
    refresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Beds"    value={stats?.total_beds     || 0} icon={BedDouble}     color="primary" />
        <StatCard title="Occupied"      value={stats?.occupied       || 0} icon={Activity}      color="danger"
          subtitle={stats ? `${stats.occupancy_rate}% occupancy` : ''} />
        <StatCard title="Available"     value={stats?.available      || 0} icon={CheckCircle}   color="success" />
        <StatCard title="Free Ventilators" value={stats?.ventilators_free||0} icon={Wind}       color="neutral" />
      </div>

      {/* Ward filter tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={() => setWard('')}
          className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
            ward === '' ? 'bg-primary-600 text-white border-primary-600' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
          }`}>All Wards</button>
        {wards.map(w => (
          <button key={w.ward} onClick={() => setWard(w.ward)}
            className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
              ward === w.ward ? 'bg-primary-600 text-white border-primary-600' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
            }`}>
            {w.ward} <span className="ml-1 text-xs opacity-70">({w.occupied}/{w.total})</span>
          </button>
        ))}
      </div>

      {/* Bed grid by ward */}
      {bedsResult.loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
          {Array.from({length:12}).map((_,i) => <div key={i} className="skeleton h-32 rounded-xl" />)}
        </div>
      ) : (
        Object.entries(grouped).map(([wardName, wardBeds]) => (
          <div key={wardName}>
            <div className="flex items-center gap-3 mb-3">
              <h3 className="font-semibold text-neutral-900">{wardName}</h3>
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full font-medium">
                  {wardBeds.filter(b => b.status === 'occupied').length} occupied
                </span>
                <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">
                  {wardBeds.filter(b => b.status === 'available').length} available
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
              {wardBeds.map(bed => (
                <BedCard key={bed.id} bed={bed}
                  onAssign={setAssignBed}
                  onRelease={handleRelease}
                />
              ))}
            </div>
          </div>
        ))
      )}

      {assignBed && <AssignModal bed={assignBed} onClose={() => setAssignBed(null)} onSuccess={refresh} />}
    </div>
  );
};

export default ICU;
