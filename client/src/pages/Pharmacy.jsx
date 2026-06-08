import React, { useState } from 'react';
import {
  Pill, AlertTriangle, Package, CheckCircle,
  ChevronLeft, ChevronRight, Plus, X, Search
} from 'lucide-react';
import { format } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import useFetch from '../hooks/useFetch';

function authHeader() { const t = localStorage.getItem('token'); return t ? { Authorization: `Bearer ${t}` } : {}; }
const json = r => r.json();
const pharmaAPI = {
  getDrugs:         (p) => fetch(`/api/pharmacy/drugs?${new URLSearchParams(p)}`, { headers: authHeader() }).then(json),
  getStats:         ()  => fetch('/api/pharmacy/drugs/stats', { headers: authHeader() }).then(json),
  updateStock:      (id,d) => fetch(`/api/pharmacy/drugs/${id}/stock`, { method:'PATCH', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify(d) }).then(json),
  getPrescriptions: (p) => fetch(`/api/pharmacy/prescriptions?${new URLSearchParams(p)}`, { headers: authHeader() }).then(json),
  dispense:         (id) => fetch(`/api/pharmacy/prescriptions/${id}/dispense`, { method:'POST', headers:authHeader() }).then(json),
};

const statusBadge = (s) => {
  const m = { dispensed:'badge-green', pending:'badge-yellow', partially_dispensed:'badge-blue', cancelled:'badge-gray' };
  return <span className={`badge ${m[s]||'badge-gray'} capitalize`}>{s?.replace('_',' ')}</span>;
};

// ── Stock Adjust Modal ────────────────────────────────────────
const StockModal = ({ drug, onClose, onSuccess }) => {
  const [qty, setQty]       = useState('');
  const [action, setAction] = useState('add');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!qty || isNaN(qty)) return;
    setSaving(true);
    try {
      await pharmaAPI.updateStock(drug.id, { quantity: parseInt(qty), action });
      onSuccess(); onClose();
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-fade-in">
        <h3 className="font-bold text-neutral-900 mb-1">Update Stock</h3>
        <p className="text-sm text-neutral-500 mb-4">{drug.name}</p>
        <div className="bg-neutral-50 rounded-xl p-3 mb-4 text-sm">
          <span className="text-neutral-500">Current stock: </span>
          <span className="font-semibold">{drug.stock_quantity} {drug.unit}</span>
        </div>
        <div className="space-y-3 mb-4">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Action</label>
            <select className="input w-full" value={action} onChange={e => setAction(e.target.value)}>
              <option value="add">Add stock</option>
              <option value="subtract">Remove stock</option>
              <option value="set">Set quantity</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Quantity</label>
            <input className="input w-full" type="number" min="0" placeholder="Enter quantity" value={qty} onChange={e => setQty(e.target.value)} />
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border text-sm font-medium text-neutral-700">Cancel</button>
          <button onClick={handleSave} disabled={saving || !qty}
            className="flex-1 px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-60">
            {saving ? 'Saving...' : 'Update'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Main ──────────────────────────────────────────────────────
const Pharmacy = () => {
  const [tab, setTab]           = useState('inventory'); // 'inventory' | 'prescriptions'
  const [search, setSearch]     = useState('');
  const [lowStock, setLowStock] = useState(false);
  const [presPage, setPresPage] = useState(1);
  const [presStatus, setPresStatus] = useState('');
  const [stockModal, setStockModal] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey(k => k + 1);

  const statsResult = useFetch(() => pharmaAPI.getStats().then(r => ({ data: r.data })), [refreshKey]);
  const drugsResult = useFetch(
    () => pharmaAPI.getDrugs({ search, low_stock: lowStock ? 'true' : '' }).then(r => ({ data: r.data })),
    [search, lowStock, refreshKey]
  );
  const presResult = useFetch(
    () => pharmaAPI.getPrescriptions({ status: presStatus, page: presPage, limit: 15 }).then(r => ({ data: r.data })),
    [presStatus, presPage, refreshKey]
  );

  const stats         = statsResult.data;
  const drugs         = drugsResult.data || [];
  const prescriptions = presResult.data?.data || [];
  const presPagination= presResult.data?.pagination;

  const handleDispense = async (id) => {
    if (!window.confirm('Mark this prescription as dispensed?')) return;
    await pharmaAPI.dispense(id);
    refresh();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Drugs"     value={stats?.total_drugs   || 0} icon={Pill}          color="primary" />
        <StatCard title="Low Stock"       value={stats?.low_stock_count||0} icon={AlertTriangle}  color="warning" subtitle="Below reorder level"
          onClick={() => { setTab('inventory'); setLowStock(true); }} />
        <StatCard title="Out of Stock"    value={stats?.out_of_stock  || 0} icon={Package}        color="danger"  />
        <StatCard title="Expiring Soon"   value={stats?.expiring_soon || 0} icon={CheckCircle}    color="neutral" subtitle="Within 30 days" />
      </div>

      {/* Tabs */}
      <div className="flex border-b border-neutral-200">
        {[['inventory','Inventory'],['prescriptions','Prescriptions']].map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === key ? 'border-primary-600 text-primary-700' : 'border-transparent text-neutral-500 hover:text-neutral-700'
            }`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'inventory' && (
        <>
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input className="input pl-9 w-full" placeholder="Search drugs..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <button onClick={() => setLowStock(v => !v)}
              className={`px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                lowStock ? 'bg-orange-50 border-orange-300 text-orange-700' : 'border-neutral-200 text-neutral-600 hover:bg-neutral-50'
              }`}>
              Low Stock Only
            </button>
          </div>
          <div className="card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-neutral-50 border-b">
                  <tr>{['Drug Name','Generic','Category','Form','Stock','Reorder Lvl','Price','Expiry','Action'].map(h => (
                    <th key={h} className="table-header text-left">{h}</th>
                  ))}</tr>
                </thead>
                <tbody>
                  {drugsResult.loading ? Array.from({length:8}).map((_,i) => (
                    <tr key={i} className="border-b"><td colSpan={9} className="table-cell"><div className="skeleton h-4 rounded w-full" /></td></tr>
                  )) : drugs.length === 0 ? (
                    <tr><td colSpan={9} className="text-center py-12 text-neutral-400 text-sm">No drugs found</td></tr>
                  ) : drugs.map(d => {
                    const isLow  = d.stock_quantity <= d.reorder_level;
                    const isOut  = d.stock_quantity === 0;
                    return (
                      <tr key={d.id} className={`table-row ${isOut ? 'bg-red-50' : isLow ? 'bg-orange-50' : ''}`}>
                        <td className="table-cell font-medium text-neutral-900">{d.name}</td>
                        <td className="table-cell text-sm text-neutral-500">{d.generic_name || '—'}</td>
                        <td className="table-cell"><span className="badge badge-blue">{d.category}</span></td>
                        <td className="table-cell text-sm text-neutral-600">{d.dosage_form}</td>
                        <td className="table-cell">
                          <span className={`font-bold text-sm ${isOut ? 'text-red-600' : isLow ? 'text-orange-600' : 'text-neutral-900'}`}>
                            {d.stock_quantity} {d.unit}
                          </span>
                          {isOut && <p className="text-xs text-red-500">Out of stock</p>}
                          {!isOut && isLow && <p className="text-xs text-orange-500">Low stock</p>}
                        </td>
                        <td className="table-cell text-sm text-neutral-600">{d.reorder_level}</td>
                        <td className="table-cell text-sm text-neutral-700">${parseFloat(d.price_per_unit).toFixed(2)}</td>
                        <td className="table-cell text-xs text-neutral-500">
                          {d.expiry_date ? format(new Date(d.expiry_date), 'MMM yyyy') : '—'}
                        </td>
                        <td className="table-cell">
                          <button onClick={() => setStockModal(d)}
                            className="px-3 py-1 bg-primary-50 text-primary-700 text-xs font-semibold rounded-lg hover:bg-primary-100 border border-primary-200">
                            Update Stock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'prescriptions' && (
        <div className="card p-0 overflow-hidden">
          <div className="px-6 py-4 border-b flex items-center justify-between">
            <h3 className="font-semibold text-neutral-900">Prescriptions</h3>
            <div className="flex items-center gap-3">
              <select className="input text-sm py-1.5" value={presStatus} onChange={e => { setPresStatus(e.target.value); setPresPage(1); }}>
                <option value="">All Status</option>
                <option value="pending">Pending</option>
                <option value="dispensed">Dispensed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-50 border-b">
                <tr>{['Patient','Doctor','Prescribed','Items','Status','Action'].map(h => (
                  <th key={h} className="table-header text-left">{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {presResult.loading ? Array.from({length:8}).map((_,i) => (
                  <tr key={i} className="border-b"><td colSpan={6} className="table-cell"><div className="skeleton h-4 rounded w-full" /></td></tr>
                )) : prescriptions.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-12 text-neutral-400 text-sm">No prescriptions found</td></tr>
                ) : prescriptions.map(pr => (
                  <tr key={pr.id} className="table-row">
                    <td className="table-cell">
                      <p className="font-medium text-neutral-900 text-sm">{pr.patient_name}</p>
                      <p className="text-xs text-neutral-400">{pr.mrn}</p>
                    </td>
                    <td className="table-cell text-sm text-neutral-600">{pr.doctor_name || '—'}</td>
                    <td className="table-cell text-xs text-neutral-500">{format(new Date(pr.prescribed_at), 'MMM dd, yyyy')}</td>
                    <td className="table-cell">
                      <div className="space-y-0.5">
                        {(pr.items || []).slice(0,2).map((item, i) => (
                          <p key={i} className="text-xs text-neutral-600">{item.drug_name} · {item.dosage}</p>
                        ))}
                        {(pr.items || []).length > 2 && <p className="text-xs text-neutral-400">+{pr.items.length-2} more</p>}
                      </div>
                    </td>
                    <td className="table-cell">{statusBadge(pr.status)}</td>
                    <td className="table-cell">
                      {pr.status === 'pending' && (
                        <button onClick={() => handleDispense(pr.id)}
                          className="px-3 py-1 bg-green-50 text-green-700 text-xs font-semibold rounded-lg hover:bg-green-100 border border-green-200">
                          Dispense
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {presPagination?.pages > 1 && (
            <div className="px-6 py-4 border-t flex items-center justify-between">
              <p className="text-sm text-neutral-500">Page {presPagination.page} of {presPagination.pages}</p>
              <div className="flex gap-2">
                <button onClick={() => setPresPage(p => Math.max(1,p-1))} disabled={presPagination.page===1} className="btn-secondary p-1.5 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
                <button onClick={() => setPresPage(p => Math.min(presPagination.pages,p+1))} disabled={presPagination.page===presPagination.pages} className="btn-secondary p-1.5 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
              </div>
            </div>
          )}
        </div>
      )}

      {stockModal && <StockModal drug={stockModal} onClose={() => setStockModal(null)} onSuccess={refresh} />}
    </div>
  );
};

export default Pharmacy;
