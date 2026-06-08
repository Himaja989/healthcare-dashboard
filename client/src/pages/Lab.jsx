import React, { useState } from 'react';
import {
  FlaskConical, AlertTriangle, CheckCircle, Clock,
  ChevronLeft, ChevronRight, Plus, X, Zap
} from 'lucide-react';
import { format } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import FilterBar, { FilterSelect } from '../components/UI/FilterBar';
import useFetch from '../hooks/useFetch';

function authHeader() { const t = localStorage.getItem('token'); return t ? { Authorization: `Bearer ${t}` } : {}; }
const json = (r) => r.json();
const labAPI = {
  getOrders: (p) => fetch(`/api/lab/orders?${new URLSearchParams(p)}`, { headers: authHeader() }).then(json),
  getStats:  ()  => fetch('/api/lab/orders/stats', { headers: authHeader() }).then(json),
  getCatalog:()  => fetch('/api/lab/catalog', { headers: authHeader() }).then(json),
  getOrder:  (id)=> fetch(`/api/lab/orders/${id}`, { headers: authHeader() }).then(json),
  createOrder:(d)=> fetch('/api/lab/orders', { method:'POST', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify(d) }).then(json),
  enterResults:(id,d)=> fetch(`/api/lab/orders/${id}/results`, { method:'POST', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify(d) }).then(json),
  updateStatus:(id,s)=> fetch(`/api/lab/orders/${id}/status`, { method:'PATCH', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify({status:s}) }).then(json),
  patients:  ()  => fetch('/api/patients?limit=200', { headers: authHeader() }).then(json),
  doctors:   ()  => fetch('/api/doctors?limit=100', { headers: authHeader() }).then(json),
};

const priorityBadge = (p) => {
  const m = { stat:'badge-red', urgent:'badge-yellow', normal:'badge-blue' };
  return <span className={`badge ${m[p]||'badge-gray'} capitalize`}>{p}</span>;
};
const statusBadge = (s) => {
  const m = { completed:'badge-green', pending:'badge-yellow', processing:'badge-blue', cancelled:'badge-gray' };
  return <span className={`badge ${m[s]||'badge-gray'} capitalize`}>{s}</span>;
};

// ── Order Detail Panel ────────────────────────────────────────
const OrderDetail = ({ orderId, onClose, onStatusChange }) => {
  const result = useFetch(() => labAPI.getOrder(orderId).then(r => ({ data: r.data })), [orderId]);
  const order  = result.data;

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30 backdrop-blur-sm" onClick={onClose} />
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-5 flex items-center justify-between flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2"><FlaskConical className="w-5 h-5" /> Lab Order</h2>
            <p className="text-blue-200 text-sm mt-0.5">{order?.patient_name} · {order?.mrn}</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30"><X className="w-4 h-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {result.loading ? (
            Array.from({length:4}).map((_,i) => <div key={i} className="skeleton h-16 rounded-xl" />)
          ) : order ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-neutral-50 rounded-xl p-3 border">
                  <p className="text-xs text-neutral-500">Status</p>
                  <div className="mt-1">{statusBadge(order.status)}</div>
                </div>
                <div className="bg-neutral-50 rounded-xl p-3 border">
                  <p className="text-xs text-neutral-500">Priority</p>
                  <div className="mt-1">{priorityBadge(order.priority)}</div>
                </div>
              </div>
              <div className="card p-4 space-y-2">
                <p className="text-xs font-semibold text-neutral-500">Order Info</p>
                <p className="text-sm"><span className="text-neutral-500">Doctor:</span> <span className="font-medium">{order.doctor_name || '—'}</span></p>
                <p className="text-sm"><span className="text-neutral-500">Ordered:</span> <span className="font-medium">{format(new Date(order.ordered_at), 'MMM dd, yyyy HH:mm')}</span></p>
                {order.notes && <p className="text-sm text-neutral-500">{order.notes}</p>}
              </div>
              {order.results?.length > 0 && (
                <div className="card p-4">
                  <p className="text-xs font-semibold text-neutral-500 mb-3">Results</p>
                  <div className="space-y-2">
                    {order.results.map((r, i) => (
                      <div key={i} className={`flex items-center justify-between p-2.5 rounded-lg border ${r.is_abnormal ? 'bg-red-50 border-red-200' : 'bg-neutral-50 border-neutral-100'}`}>
                        <div>
                          <p className="text-xs font-medium text-neutral-800">{r.test_name}</p>
                          <p className="text-xs text-neutral-500">Normal: {r.normal_range || '—'}</p>
                        </div>
                        <div className="text-right">
                          <p className={`text-sm font-bold ${r.is_abnormal ? 'text-red-600' : 'text-neutral-900'}`}>{r.value} {r.unit}</p>
                          {r.is_abnormal && <p className="text-xs text-red-500">⚠ Abnormal</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {order.status !== 'completed' && order.status !== 'cancelled' && (
                <div className="flex gap-2">
                  {order.status === 'pending' && (
                    <button onClick={() => { onStatusChange(orderId, 'processing'); onClose(); }}
                      className="flex-1 px-3 py-2 bg-blue-50 text-blue-700 text-sm font-semibold rounded-lg hover:bg-blue-100 border border-blue-200">
                      Mark Processing
                    </button>
                  )}
                  <button onClick={() => { onStatusChange(orderId, 'completed'); onClose(); }}
                    className="flex-1 px-3 py-2 bg-green-50 text-green-700 text-sm font-semibold rounded-lg hover:bg-green-100 border border-green-200">
                    Mark Completed
                  </button>
                </div>
              )}
            </>
          ) : <p className="text-neutral-400 text-sm">Order not found.</p>}
        </div>
      </div>
    </div>
  );
};

// ── Create Order Modal ────────────────────────────────────────
const CreateOrderModal = ({ onClose, onSuccess }) => {
  const [form, setForm]     = useState({ patient_id:'', doctor_id:'', priority:'normal', notes:'' });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors]   = useState([]);

  React.useEffect(() => {
    labAPI.patients().then(r => setPatients(r.data?.data || r.data || []));
    labAPI.doctors().then(r => setDoctors(Array.isArray(r.data) ? r.data : []));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.patient_id) { setError('Select a patient.'); return; }
    setSaving(true);
    try {
      await labAPI.createOrder(form);
      onSuccess(); onClose();
    } catch { setError('Failed to create order.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="text-base font-bold text-neutral-900">New Lab Order</h2>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500"><X className="w-3.5 h-3.5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Patient *</label>
            <select className="input w-full" value={form.patient_id} onChange={e => setForm(f => ({...f,patient_id:e.target.value}))} required>
              <option value="">Select patient</option>
              {patients.map(p => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} — {p.mrn}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Ordering Doctor</label>
            <select className="input w-full" value={form.doctor_id} onChange={e => setForm(f => ({...f,doctor_id:e.target.value}))}>
              <option value="">Select doctor</option>
              {doctors.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Priority</label>
            <select className="input w-full" value={form.priority} onChange={e => setForm(f => ({...f,priority:e.target.value}))}>
              <option value="normal">Normal</option>
              <option value="urgent">Urgent</option>
              <option value="stat">STAT (Critical)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Clinical Notes</label>
            <textarea className="input w-full h-20 resize-none" placeholder="e.g. Rule out anemia, pre-op workup..."
              value={form.notes} onChange={e => setForm(f => ({...f,notes:e.target.value}))} />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border text-sm font-medium text-neutral-700">Cancel</button>
            <button type="submit" disabled={saving}
              className="flex-1 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60">
              {saving ? 'Saving...' : 'Create Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Main ──────────────────────────────────────────────────────
const Lab = () => {
  const [filters, setFilters]   = useState({ status:'', priority:'' });
  const [page, setPage]         = useState(1);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey(k => k + 1);

  const statsResult = useFetch(() => labAPI.getStats().then(r => ({ data: r.data })), [refreshKey]);
  const ordersResult = useFetch(() => labAPI.getOrders({ ...filters, page, limit: 20 }).then(r => ({ data: r.data })), [filters, page, refreshKey]);

  const stats  = statsResult.data;
  const orders = ordersResult.data?.data || [];
  const pagination = ordersResult.data?.pagination;

  const handleStatusChange = async (id, status) => {
    await labAPI.updateStatus(id, status);
    refresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Orders"    value={stats?.total_orders  || 0} icon={FlaskConical}   color="primary" />
        <StatCard title="Pending"         value={stats?.pending       || 0} icon={Clock}          color="warning" subtitle="Awaiting processing" />
        <StatCard title="Completed Today" value={stats?.today_orders  || 0} icon={CheckCircle}    color="success" />
        <StatCard title="Abnormal Results"value={stats?.abnormal_results||0}icon={AlertTriangle}  color="danger"  subtitle="Flagged results" />
      </div>

      <FilterBar filters={filters} onReset={() => { setFilters({ status:'', priority:'' }); setPage(1); }}>
        <FilterSelect label="Status" value={filters.status}
          onChange={v => { setFilters(f => ({...f,status:v})); setPage(1); }}
          options={['pending','processing','completed','cancelled'].map(s => ({ value:s, label:s.charAt(0).toUpperCase()+s.slice(1) }))} />
        <FilterSelect label="Priority" value={filters.priority}
          onChange={v => { setFilters(f => ({...f,priority:v})); setPage(1); }}
          options={['normal','urgent','stat'].map(s => ({ value:s, label:s.toUpperCase() }))} />
      </FilterBar>

      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h3 className="font-semibold text-neutral-900">Lab Orders</h3>
          <div className="flex items-center gap-3">
            <span className="text-sm text-neutral-500">{pagination?.total || 0} orders</span>
            <button onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700">
              <Plus className="w-4 h-4" /> New Order
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b">
              <tr>{['Patient','Doctor','Priority','Status','Results','Abnormal','Ordered'].map(h => <th key={h} className="table-header text-left">{h}</th>)}</tr>
            </thead>
            <tbody>
              {ordersResult.loading ? Array.from({length:8}).map((_,i) => (
                <tr key={i} className="border-b"><td colSpan={7} className="table-cell"><div className="skeleton h-4 rounded w-full" /></td></tr>
              )) : orders.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-12 text-neutral-400 text-sm">No orders found</td></tr>
              ) : orders.map(o => (
                <tr key={o.id} className="table-row cursor-pointer" onClick={() => setSelectedOrder(o.id)}>
                  <td className="table-cell">
                    <p className="font-medium text-neutral-900 text-sm">{o.patient_name}</p>
                    <p className="text-xs text-neutral-400">{o.mrn}</p>
                  </td>
                  <td className="table-cell text-sm text-neutral-600">{o.doctor_name || '—'}</td>
                  <td className="table-cell">{priorityBadge(o.priority)}</td>
                  <td className="table-cell">{statusBadge(o.status)}</td>
                  <td className="table-cell text-sm text-neutral-600">{o.result_count || 0} tests</td>
                  <td className="table-cell">
                    {parseInt(o.abnormal_count) > 0
                      ? <span className="text-red-600 text-sm font-semibold flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" />{o.abnormal_count}</span>
                      : <span className="text-neutral-400 text-sm">—</span>
                    }
                  </td>
                  <td className="table-cell text-xs text-neutral-500">{format(new Date(o.ordered_at), 'MMM dd, HH:mm')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pagination?.pages > 1 && (
          <div className="px-6 py-4 border-t flex items-center justify-between">
            <p className="text-sm text-neutral-500">Page {pagination.page} of {pagination.pages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={pagination.page===1} className="btn-secondary p-1.5 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setPage(p => Math.min(pagination.pages,p+1))} disabled={pagination.page===pagination.pages} className="btn-secondary p-1.5 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>

      {selectedOrder && <OrderDetail orderId={selectedOrder} onClose={() => setSelectedOrder(null)} onStatusChange={handleStatusChange} />}
      {showCreate    && <CreateOrderModal onClose={() => setShowCreate(false)} onSuccess={refresh} />}
    </div>
  );
};

export default Lab;
