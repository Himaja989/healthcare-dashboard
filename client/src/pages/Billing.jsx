import React, { useState } from 'react';
import {
  DollarSign, CreditCard, Clock, CheckCircle, X, Plus,
  ChevronLeft, ChevronRight, Trash2, Receipt
} from 'lucide-react';
import { format } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import FilterBar, { FilterSelect } from '../components/UI/FilterBar';
import useFetch from '../hooks/useFetch';

const billingAPI = {
  getAll:   (p) => fetch(`/api/billing?${new URLSearchParams(p)}`, { headers: authHeader() }).then(r => r.json()),
  getStats: ()  => fetch('/api/billing/stats', { headers: authHeader() }).then(r => r.json()),
  create:   (d) => fetch('/api/billing', { method:'POST', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify(d) }).then(r => r.json()),
  pay:      (id,d) => fetch(`/api/billing/${id}/pay`, { method:'PATCH', headers:{...authHeader(),'Content-Type':'application/json'}, body:JSON.stringify(d) }).then(r => r.json()),
  patients: ()  => fetch('/api/patients?limit=200', { headers: authHeader() }).then(r => r.json()),
};
function authHeader() { const t = localStorage.getItem('token'); return t ? { Authorization: `Bearer ${t}` } : {}; }

const statusBadge = (s) => {
  const m = { paid:'badge-green', pending:'badge-yellow', partial:'badge-blue', cancelled:'badge-gray' };
  return <span className={`badge ${m[s] || 'badge-gray'} capitalize`}>{s}</span>;
};

const fmt = (n) => `$${parseFloat(n || 0).toFixed(2)}`;

// ── Create Bill Modal ──────────────────────────────────────────
const CreateBillModal = ({ onClose, onSuccess }) => {
  const [patientId, setPatientId]   = useState('');
  const [items, setItems]           = useState([{ description: '', qty: 1, unit_price: '', total: '' }]);
  const [discount, setDiscount]     = useState('0');
  const [payMethod, setPayMethod]   = useState('Cash');
  const [saving, setSaving]         = useState(false);
  const [error, setError]           = useState('');
  const [patients, setPatients]     = useState([]);

  React.useEffect(() => {
    billingAPI.patients().then(r => {
      const list = r.data?.data || r.data || [];
      setPatients(list);
    });
  }, []);

  const updateItem = (i, key, val) => {
    setItems(prev => {
      const next = [...prev];
      next[i] = { ...next[i], [key]: val };
      if (key === 'qty' || key === 'unit_price') {
        const qty = parseFloat(key === 'qty' ? val : next[i].qty) || 0;
        const up  = parseFloat(key === 'unit_price' ? val : next[i].unit_price) || 0;
        next[i].total = (qty * up).toFixed(2);
      }
      return next;
    });
  };
  const addItem    = () => setItems(p => [...p, { description:'', qty:1, unit_price:'', total:'' }]);
  const removeItem = (i) => setItems(p => p.filter((_,j) => j !== i));

  const subtotal = items.reduce((s, it) => s + parseFloat(it.total || 0), 0);
  const tax      = subtotal * 0.05;
  const total    = subtotal + tax - parseFloat(discount || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patientId) { setError('Select a patient.'); return; }
    if (items.some(it => !it.description.trim())) { setError('All items need a description.'); return; }
    setSaving(true);
    try {
      const mapped = items.map(it => ({
        description: it.description, qty: parseFloat(it.qty), unit_price: parseFloat(it.unit_price), total: parseFloat(it.total)
      }));
      await billingAPI.create({ patient_id: patientId, items: mapped, discount, payment_method: payMethod });
      onSuccess(); onClose();
    } catch { setError('Failed to create bill.'); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-fade-in">
        <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0">
          <h2 className="text-base font-bold text-neutral-900 flex items-center gap-2">
            <Receipt className="w-4 h-4 text-primary-600" /> New Bill
          </h2>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          {error && <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-2 rounded-lg">{error}</div>}

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Patient *</label>
            <select className="input w-full" value={patientId} onChange={e => setPatientId(e.target.value)} required>
              <option value="">Select patient</option>
              {patients.map(p => <option key={p.id} value={p.id}>{p.first_name} {p.last_name} — {p.mrn}</option>)}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-neutral-500">Line Items *</label>
              <button type="button" onClick={addItem} className="text-xs text-primary-600 hover:text-primary-700 font-medium flex items-center gap-1">
                <Plus className="w-3 h-3" /> Add item
              </button>
            </div>
            <div className="space-y-2">
              {items.map((item, i) => (
                <div key={i} className="grid grid-cols-12 gap-2 items-center">
                  <input className="input col-span-5 text-sm" placeholder="Description" value={item.description}
                    onChange={e => updateItem(i, 'description', e.target.value)} required />
                  <input className="input col-span-2 text-sm" type="number" placeholder="Qty" min="1" value={item.qty}
                    onChange={e => updateItem(i, 'qty', e.target.value)} />
                  <input className="input col-span-2 text-sm" type="number" placeholder="Price" min="0" step="0.01" value={item.unit_price}
                    onChange={e => updateItem(i, 'unit_price', e.target.value)} />
                  <div className="col-span-2 text-sm font-medium text-neutral-700 text-right">{fmt(item.total)}</div>
                  {items.length > 1 && (
                    <button type="button" onClick={() => removeItem(i)} className="col-span-1 text-red-400 hover:text-red-600 transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Discount ($)</label>
              <input className="input w-full" type="number" min="0" step="0.01" value={discount}
                onChange={e => setDiscount(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Payment Method</label>
              <select className="input w-full" value={payMethod} onChange={e => setPayMethod(e.target.value)}>
                <option>Cash</option><option>Card</option><option>Insurance</option><option>UPI</option>
              </select>
            </div>
          </div>

          <div className="bg-neutral-50 rounded-xl p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-neutral-600"><span>Subtotal</span><span>{fmt(subtotal)}</span></div>
            <div className="flex justify-between text-neutral-600"><span>Tax (5%)</span><span>{fmt(tax)}</span></div>
            <div className="flex justify-between text-neutral-600"><span>Discount</span><span>-{fmt(discount)}</span></div>
            <div className="flex justify-between font-bold text-neutral-900 text-base pt-1 border-t border-neutral-200">
              <span>Total</span><span>{fmt(total)}</span>
            </div>
          </div>
        </form>
        <div className="px-6 py-4 border-t flex justify-end gap-3 flex-shrink-0">
          <button type="button" onClick={onClose} className="px-5 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50">Cancel</button>
          <button onClick={handleSubmit} disabled={saving} className="px-6 py-2 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-60 flex items-center gap-2">
            {saving ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Receipt className="w-4 h-4" />}
            Create Bill
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Pay Modal ─────────────────────────────────────────────────
const PayModal = ({ bill, onClose, onSuccess }) => {
  const [amount, setAmount]     = useState(parseFloat(bill.total - bill.paid_amount).toFixed(2));
  const [method, setMethod]     = useState('Cash');
  const [saving, setSaving]     = useState(false);

  const handlePay = async () => {
    setSaving(true);
    try {
      await billingAPI.pay(bill.id, { paid_amount: parseFloat(bill.paid_amount) + parseFloat(amount), payment_method: method });
      onSuccess(); onClose();
    } finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-fade-in">
        <h3 className="font-bold text-neutral-900 mb-1">Record Payment</h3>
        <p className="text-sm text-neutral-500 mb-4">{bill.bill_number} · {bill.patient_name}</p>
        <div className="bg-neutral-50 rounded-xl p-3 mb-4 text-sm space-y-1">
          <div className="flex justify-between"><span>Total</span><span className="font-medium">{fmt(bill.total)}</span></div>
          <div className="flex justify-between text-green-600"><span>Paid</span><span>{fmt(bill.paid_amount)}</span></div>
          <div className="flex justify-between text-orange-600 font-semibold"><span>Balance</span><span>{fmt(bill.total - bill.paid_amount)}</span></div>
        </div>
        <div className="space-y-3 mb-4">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Amount Received</label>
            <input className="input w-full" type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Payment Method</label>
            <select className="input w-full" value={method} onChange={e => setMethod(e.target.value)}>
              <option>Cash</option><option>Card</option><option>Insurance</option><option>UPI</option>
            </select>
          </div>
        </div>
        <div className="flex gap-3">
          <button onClick={onClose} className="flex-1 px-4 py-2 rounded-lg border text-sm font-medium text-neutral-700">Cancel</button>
          <button onClick={handlePay} disabled={saving} className="flex-1 px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-60">
            {saving ? 'Saving...' : 'Confirm Payment'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Main ──────────────────────────────────────────────────────
const Billing = () => {
  const [filters, setFilters]   = useState({ status: '' });
  const [page, setPage]         = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [payBill, setPayBill]   = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = () => setRefreshKey(k => k + 1);

  const statsResult = useFetch(() =>
    billingAPI.getStats().then(r => ({ data: r.data })), [refreshKey]
  );
  const listResult = useFetch(() =>
    billingAPI.getAll({ ...filters, page, limit: 20 }).then(r => ({ data: r.data })), [filters, page, refreshKey]
  );

  const stats    = statsResult.data;
  const bills    = listResult.data?.data || [];
  const pagination = listResult.data?.pagination;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Revenue"   value={`$${parseFloat(stats?.total_revenue   || 0).toLocaleString(undefined, {minimumFractionDigits:0})}`} icon={DollarSign}  color="primary" />
        <StatCard title="Collected"       value={`$${parseFloat(stats?.total_collected || 0).toLocaleString(undefined, {minimumFractionDigits:0})}`} icon={CheckCircle} color="success" subtitle="Total paid" />
        <StatCard title="Outstanding"     value={`$${parseFloat(stats?.outstanding     || 0).toLocaleString(undefined, {minimumFractionDigits:0})}`} icon={Clock}       color="warning" subtitle="Unpaid balance" />
        <StatCard title="Pending Bills"   value={stats?.pending_count || 0}                                                                           icon={CreditCard}  color="danger"  subtitle="Awaiting payment" />
      </div>

      <FilterBar filters={filters} onReset={() => { setFilters({ status: '' }); setPage(1); }}>
        <FilterSelect label="Status" value={filters.status}
          onChange={v => { setFilters(f => ({ ...f, status: v })); setPage(1); }}
          options={['pending','paid','partial','cancelled'].map(s => ({ value:s, label:s.charAt(0).toUpperCase()+s.slice(1) }))} />
      </FilterBar>

      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b flex items-center justify-between">
          <h3 className="font-semibold text-neutral-900">Bills</h3>
          <div className="flex items-center gap-3">
            <span className="text-sm text-neutral-500">{pagination?.total || 0} records</span>
            <button onClick={() => setShowCreate(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors">
              <Plus className="w-4 h-4" /> New Bill
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b">
              <tr>
                {['Bill #','Patient','Date','Total','Paid','Balance','Status','Action'].map(h => (
                  <th key={h} className="table-header text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {listResult.loading ? Array.from({length:8}).map((_,i) => (
                <tr key={i} className="border-b border-neutral-50">
                  {Array.from({length:8}).map((_,j) => <td key={j} className="table-cell"><div className="skeleton h-4 rounded w-20" /></td>)}
                </tr>
              )) : bills.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-neutral-400 text-sm">No bills found</td></tr>
              ) : bills.map(b => {
                const balance = parseFloat(b.total) - parseFloat(b.paid_amount);
                return (
                  <tr key={b.id} className="table-row">
                    <td className="table-cell font-mono text-xs text-neutral-600">{b.bill_number}</td>
                    <td className="table-cell">
                      <div>
                        <p className="font-medium text-neutral-900 text-sm">{b.patient_name}</p>
                        <p className="text-xs text-neutral-400">{b.mrn}</p>
                      </div>
                    </td>
                    <td className="table-cell text-sm text-neutral-600">{format(new Date(b.bill_date), 'MMM dd, yyyy')}</td>
                    <td className="table-cell font-semibold text-neutral-900">{fmt(b.total)}</td>
                    <td className="table-cell text-green-700">{fmt(b.paid_amount)}</td>
                    <td className="table-cell text-orange-600">{fmt(balance)}</td>
                    <td className="table-cell">{statusBadge(b.status)}</td>
                    <td className="table-cell">
                      {(b.status === 'pending' || b.status === 'partial') && (
                        <button onClick={() => setPayBill(b)}
                          className="px-3 py-1 bg-green-50 text-green-700 text-xs font-semibold rounded-lg hover:bg-green-100 transition-colors border border-green-200">
                          Pay
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {pagination?.pages > 1 && (
          <div className="px-6 py-4 border-t flex items-center justify-between">
            <p className="text-sm text-neutral-500">Page {pagination.page} of {pagination.pages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1,p-1))} disabled={pagination.page===1}
                className="btn-secondary p-1.5 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setPage(p => Math.min(pagination.pages,p+1))} disabled={pagination.page===pagination.pages}
                className="btn-secondary p-1.5 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>

      {showCreate && <CreateBillModal onClose={() => setShowCreate(false)} onSuccess={refresh} />}
      {payBill    && <PayModal bill={payBill} onClose={() => setPayBill(null)} onSuccess={refresh} />}
    </div>
  );
};

export default Billing;
