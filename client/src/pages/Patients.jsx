import React, { useState, useCallback } from 'react';
import {
  Users, UserCheck, AlertTriangle, UserMinus,
  ChevronLeft, ChevronRight, X,
  Phone, Mail, MapPin, Calendar, Building2, Shield, Activity,
  Bed, Clock, UserPlus, LogOut
} from 'lucide-react';
import { format, differenceInYears, differenceInDays } from 'date-fns';
import StatCard from '../components/UI/StatCard';
import FilterBar, { FilterSelect, FilterInput } from '../components/UI/FilterBar';
import { patientsAPI, departmentsAPI, doctorsAPI, appointmentsAPI } from '../services/api';
import useFetch from '../hooks/useFetch';

const DEPARTMENTS = ['Emergency', 'Cardiology', 'Orthopedics', 'Neurology', 'Pediatrics', 'Oncology', 'General Surgery', 'ICU'];
const STATUSES    = ['active', 'stable', 'critical', 'discharged'];

const statusBadge = (status) => {
  const map = { active: 'badge-blue', stable: 'badge-green', critical: 'badge-red', discharged: 'badge-gray' };
  return <span className={`badge ${map[status] || 'badge-gray'} capitalize`}>{status}</span>;
};

const statusColors = {
  active: 'bg-primary-500', stable: 'bg-success-500',
  critical: 'bg-danger-500', discharged: 'bg-neutral-400'
};

// ── Info Row ──────────────────────────────────────────────────────────────────
const InfoRow = ({ icon: Icon, label, value }) => (
  <div className="flex items-start gap-3">
    <div className="w-7 h-7 rounded-lg bg-primary-50 flex items-center justify-center flex-shrink-0 mt-0.5">
      <Icon className="w-3.5 h-3.5 text-primary-600" />
    </div>
    <div>
      <p className="text-xs text-neutral-400">{label}</p>
      <p className="text-sm font-medium text-neutral-800">{value}</p>
    </div>
  </div>
);

// ── Discharge Modal ───────────────────────────────────────────────────────────
const DischargeModal = ({ patient, onClose, onSuccess }) => {
  const now = new Date();
  const localNow = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString().slice(0, 16);

  const [form, setForm]     = useState({ discharged_at: localNow, discharge_status: 'recovered', notes: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await patientsAPI.discharge(patient.id, form);
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Discharge failed. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-100 flex items-center justify-center">
              <LogOut className="w-4 h-4 text-orange-600" />
            </div>
            <div>
              <h2 className="text-base font-bold text-neutral-900">Discharge Patient</h2>
              <p className="text-xs text-neutral-500">{patient.first_name} {patient.last_name} · {patient.mrn}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">{error}</div>
          )}

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Discharge Date &amp; Time</label>
            <input
              type="datetime-local"
              className="input w-full"
              value={form.discharged_at}
              onChange={e => setForm(f => ({ ...f, discharged_at: e.target.value }))}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Discharge Status</label>
            <select
              className="input w-full"
              value={form.discharge_status}
              onChange={e => setForm(f => ({ ...f, discharge_status: e.target.value }))}
            >
              <option value="recovered">Recovered</option>
              <option value="transferred">Transferred to another facility</option>
              <option value="against_advice">Against Medical Advice</option>
              <option value="deceased">Deceased</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Discharge Notes (optional)</label>
            <textarea
              className="input w-full h-20 resize-none"
              placeholder="e.g. Patient recovered well, follow-up in 2 weeks..."
              value={form.notes}
              onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={saving}
              className="flex-1 px-4 py-2 rounded-lg bg-orange-500 text-white text-sm font-semibold hover:bg-orange-600 transition-colors disabled:opacity-60 flex items-center justify-center gap-2">
              {saving
                ? <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Processing...</>
                : <><LogOut className="w-4 h-4" /> Confirm Discharge</>
              }
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Patient Detail Side Panel ─────────────────────────────────────────────────
const PatientDetail = ({ patient, onClose, onDischarge }) => {
  const { data, loading } = useFetch(() => patientsAPI.getOne(patient.id), [patient.id]);
  const [showDischarge, setShowDischarge] = useState(false);
  const p = data || patient;
  const isInpatient = p.visit_kind === 'inpatient' || p.admitted_at;
  const isStillAdmitted = isInpatient && p.admitted_at && !p.discharged_at;

  // Calculate length of stay for inpatients
  const los = isInpatient && p.admitted_at && p.discharged_at
    ? differenceInDays(new Date(p.discharged_at), new Date(p.admitted_at))
    : null;

  const handleDischargeSuccess = () => {
    onDischarge();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="flex-1 bg-black/30 backdrop-blur-sm" onClick={onClose} />

      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-primary-600 to-primary-700 px-6 py-5 flex items-start justify-between flex-shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center text-white text-xl font-bold">
              {p.first_name?.charAt(0)}{p.last_name?.charAt(0)}
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">{p.first_name} {p.last_name}</h2>
              <p className="text-primary-200 text-sm font-mono">{p.mrn}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <div className={`w-2 h-2 rounded-full ${statusColors[p.status]} animate-pulse`} />
                <span className="text-white text-xs capitalize font-medium">{p.status}</span>
                {isInpatient && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-white/20 text-white font-medium">
                    Inpatient
                  </span>
                )}
              </div>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-white hover:bg-white/30 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Discharge button — only for currently admitted inpatients */}
        {isStillAdmitted && (
          <div className="px-6 py-3 bg-orange-50 border-b border-orange-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bed className="w-4 h-4 text-orange-500" />
              <span className="text-sm text-orange-700 font-medium">Currently admitted</span>
            </div>
            <button
              onClick={() => setShowDischarge(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white text-xs font-semibold rounded-lg hover:bg-orange-600 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Discharge
            </button>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {loading && !data ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="skeleton h-16 rounded-xl" />
              ))}
            </div>
          ) : (
            <>
              {/* Quick stats */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-neutral-50 rounded-xl p-3 text-center border border-neutral-100">
                  <p className="text-xs text-neutral-500">Age</p>
                  <p className="text-xl font-bold text-neutral-900 mt-0.5">
                    {p.date_of_birth ? differenceInYears(new Date(), new Date(p.date_of_birth)) : '—'}
                  </p>
                </div>
                <div className="bg-neutral-50 rounded-xl p-3 text-center border border-neutral-100">
                  <p className="text-xs text-neutral-500">Gender</p>
                  <p className="text-sm font-bold text-neutral-900 mt-0.5">{p.gender || '—'}</p>
                </div>
                <div className="bg-neutral-50 rounded-xl p-3 text-center border border-neutral-100">
                  <p className="text-xs text-neutral-500">DOB</p>
                  <p className="text-xs font-bold text-neutral-900 mt-0.5">
                    {p.date_of_birth ? format(new Date(p.date_of_birth), 'MMM d, yyyy') : '—'}
                  </p>
                </div>
              </div>

              {/* Inpatient admission info */}
              {isInpatient && (
                <div className="card p-4 space-y-3 border-l-4 border-blue-400">
                  <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-2">
                    <Bed className="w-4 h-4 text-blue-500" /> Hospital Admission
                  </h3>
                  <InfoRow icon={Calendar} label="Admitted"
                    value={p.admitted_at ? format(new Date(p.admitted_at), 'MMM dd, yyyy · HH:mm') : '—'} />
                  <InfoRow icon={Calendar} label="Discharged"
                    value={p.discharged_at
                      ? format(new Date(p.discharged_at), 'MMM dd, yyyy · HH:mm')
                      : 'Still admitted'} />
                  {los !== null && (
                    <InfoRow icon={Clock} label="Length of Stay" value={`${los} day${los !== 1 ? 's' : ''}`} />
                  )}
                  {(p.room_number || data?.admissions?.[0]?.room_number) && (
                    <InfoRow icon={Building2} label="Room / Bed"
                      value={p.room_number || data.admissions[0].room_number} />
                  )}
                  {data?.admissions?.[0]?.admission_reason && (
                    <InfoRow icon={Activity} label="Admission Reason"
                      value={data.admissions[0].admission_reason} />
                  )}
                  {data?.admissions?.[0]?.doctor_name && (
                    <InfoRow icon={Users} label="Assigned Doctor"
                      value={data.admissions[0].doctor_name} />
                  )}
                </div>
              )}

              {/* Patient Info */}
              <div className="card p-4 space-y-3">
                <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary-500" /> Patient Information
                </h3>
                <InfoRow icon={Building2} label="Department" value={p.department || '—'} />
                <InfoRow icon={Shield} label="Insurance"   value={p.insurance_provider || 'Not provided'} />
                {!isInpatient && (
                  <InfoRow icon={Calendar} label="Visit Type"
                    value={p.last_visit_type || (data?.appointments?.[0]?.visit_type) || '—'} />
                )}
              </div>

              {/* Contact */}
              {(p.phone || p.email || p.address) && (
                <div className="card p-4 space-y-3">
                  <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-2">
                    <Phone className="w-4 h-4 text-primary-500" /> Contact
                  </h3>
                  {p.phone   && <InfoRow icon={Phone}  label="Phone"   value={p.phone} />}
                  {p.email   && <InfoRow icon={Mail}   label="Email"   value={p.email} />}
                  {p.address && <InfoRow icon={MapPin} label="Address" value={p.address} />}
                </div>
              )}

              {/* Recent Appointments */}
              <div className="card p-4">
                <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-2 mb-3">
                  <Activity className="w-4 h-4 text-primary-500" />
                  {isInpatient ? 'Appointment History' : 'Recent Visits'}
                </h3>
                {data?.appointments?.length > 0 ? (
                  <div className="space-y-2">
                    {data.appointments.map((a) => (
                      <div key={a.id} className="flex items-center justify-between p-2.5 bg-neutral-50 rounded-lg border border-neutral-100">
                        <div>
                          <p className="text-xs font-medium text-neutral-800">{a.doctor_name}</p>
                          <p className="text-xs text-neutral-500 mt-0.5 capitalize">{a.visit_type} · {a.department}</p>
                          {a.wait_time_minutes > 0 && (
                            <p className="text-xs text-neutral-400 mt-0.5">Wait: {a.wait_time_minutes}min</p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-neutral-600">
                            {format(new Date(a.appointment_date), 'MMM d, yyyy')}
                          </p>
                          <span className={`badge text-xs mt-0.5 ${
                            a.status === 'completed' ? 'badge-green' :
                            a.status === 'cancelled' ? 'badge-red'   :
                            a.status === 'no-show'   ? 'badge-yellow' : 'badge-blue'
                          } capitalize`}>{a.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-neutral-400 text-center py-3">No appointments on record</p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {showDischarge && (
        <DischargeModal
          patient={p}
          onClose={() => setShowDischarge(false)}
          onSuccess={handleDischargeSuccess}
        />
      )}
    </div>
  );
};

// ── Add Patient Modal ─────────────────────────────────────────────────────────
const EMPTY_FORM = {
  first_name: '', last_name: '', date_of_birth: '', gender: '',
  phone: '', email: '', address: '', insurance_provider: '',
  department_id: '', visit_type: 'outpatient',
  // appointment fields
  doctor_id: '', appointment_date: '', appointment_time: '', appt_visit_type: 'consultation',
  // inpatient fields
  admission_reason: '', room_number: '', admitted_at: ''
};

const AddPatientModal = ({ departments, doctors, onClose, onSuccess }) => {
  const [form, setForm]     = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.first_name.trim() || !form.last_name.trim() || !form.date_of_birth || !form.gender) {
      setError('First name, last name, date of birth, and gender are required.');
      return;
    }
    if (!form.doctor_id) {
      setError('Please select a consulting doctor.');
      return;
    }
    if (!form.appointment_date || !form.appointment_time) {
      setError('Please enter the appointment date and time.');
      return;
    }
    setSaving(true);
    try {
      // 1. Create the patient record
      const patRes = await patientsAPI.create(form);
      const patient = patRes.data?.data || patRes.data;

      // 2. Create the appointment (links patient ↔ doctor)
      await appointmentsAPI.create({
        patient_id:        patient.id,
        doctor_id:         form.doctor_id,
        department_id:     form.department_id || null,
        appointment_date:  form.appointment_date,
        appointment_time:  form.appointment_time,
        visit_type:        form.appt_visit_type,
        notes:             form.visit_type === 'inpatient' ? form.admission_reason : null
      });

      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save patient. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const isInpatient = form.visit_type === 'inpatient';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col animate-fade-in">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-neutral-100 flex-shrink-0">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">Register New Patient</h2>
            <p className="text-sm text-neutral-500 mt-0.5">Fill in the patient details below</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:bg-neutral-200 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="p-6 space-y-6">

            {error && (
              <div className="bg-danger-50 border border-danger-200 text-danger-700 text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}

            {/* Visit type selector */}
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-2">Visit Type</label>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'outpatient', label: 'Outpatient', desc: 'Same-day visit, consultation or checkup', icon: '🏃' },
                  { value: 'inpatient',  label: 'Inpatient',  desc: 'Hospital admission, overnight stay',     icon: '🛏️' }
                ].map(opt => (
                  <button type="button" key={opt.value}
                    onClick={() => set('visit_type', opt.value)}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      form.visit_type === opt.value
                        ? 'border-primary-500 bg-primary-50'
                        : 'border-neutral-200 hover:border-neutral-300'
                    }`}>
                    <div className="text-xl mb-1">{opt.icon}</div>
                    <p className="text-sm font-semibold text-neutral-900">{opt.label}</p>
                    <p className="text-xs text-neutral-500 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Personal info */}
            <div>
              <h3 className="text-sm font-semibold text-neutral-700 mb-3 pb-2 border-b border-neutral-100">Personal Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">First Name <span className="text-danger-500">*</span></label>
                  <input className="input w-full" placeholder="e.g. Sarah" value={form.first_name}
                    onChange={e => set('first_name', e.target.value)} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Last Name <span className="text-danger-500">*</span></label>
                  <input className="input w-full" placeholder="e.g. Johnson" value={form.last_name}
                    onChange={e => set('last_name', e.target.value)} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Date of Birth <span className="text-danger-500">*</span></label>
                  <input type="date" className="input w-full" value={form.date_of_birth}
                    onChange={e => set('date_of_birth', e.target.value)} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Gender <span className="text-danger-500">*</span></label>
                  <select className="input w-full" value={form.gender} onChange={e => set('gender', e.target.value)} required>
                    <option value="">Select gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Contact */}
            <div>
              <h3 className="text-sm font-semibold text-neutral-700 mb-3 pb-2 border-b border-neutral-100">Contact Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Phone Number</label>
                  <input className="input w-full" placeholder="e.g. 555-0123" value={form.phone}
                    onChange={e => set('phone', e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Email Address</label>
                  <input type="email" className="input w-full" placeholder="e.g. patient@email.com" value={form.email}
                    onChange={e => set('email', e.target.value)} />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Home Address</label>
                  <input className="input w-full" placeholder="Street, City, State" value={form.address}
                    onChange={e => set('address', e.target.value)} />
                </div>
              </div>
            </div>

            {/* Medical */}
            <div>
              <h3 className="text-sm font-semibold text-neutral-700 mb-3 pb-2 border-b border-neutral-100">Medical Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Department</label>
                  <select className="input w-full" value={form.department_id} onChange={e => set('department_id', e.target.value)}>
                    <option value="">Select department</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Insurance Provider</label>
                  <input className="input w-full" placeholder="e.g. Blue Cross" value={form.insurance_provider}
                    onChange={e => set('insurance_provider', e.target.value)} />
                </div>
              </div>
            </div>

            {/* Consultation / Appointment */}
            <div>
              <h3 className="text-sm font-semibold text-neutral-700 mb-3 pb-2 border-b border-neutral-100">
                Consultation Details <span className="text-danger-500">*</span>
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Consulting Doctor <span className="text-danger-500">*</span></label>
                  <select className="input w-full" value={form.doctor_id} onChange={e => set('doctor_id', e.target.value)} required>
                    <option value="">Select doctor</option>
                    {doctors.map(d => (
                      <option key={d.id} value={d.id}>{d.name} — {d.specialization}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Appointment Date <span className="text-danger-500">*</span></label>
                  <input type="date" className="input w-full" value={form.appointment_date}
                    onChange={e => set('appointment_date', e.target.value)} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Appointment Time <span className="text-danger-500">*</span></label>
                  <input type="time" className="input w-full" value={form.appointment_time}
                    onChange={e => set('appointment_time', e.target.value)} required />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Visit Reason</label>
                  <select className="input w-full" value={form.appt_visit_type} onChange={e => set('appt_visit_type', e.target.value)}>
                    <option value="consultation">Consultation</option>
                    <option value="follow-up">Follow-up</option>
                    <option value="checkup">Checkup</option>
                    <option value="procedure">Procedure</option>
                    <option value="emergency">Emergency</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Inpatient-only fields */}
            {isInpatient && (
              <div>
                <h3 className="text-sm font-semibold text-blue-700 mb-3 pb-2 border-b border-blue-100">Admission Details</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-neutral-500 mb-1">Admission Date &amp; Time</label>
                    <input type="datetime-local" className="input w-full" value={form.admitted_at}
                      onChange={e => set('admitted_at', e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-500 mb-1">Room / Bed Number</label>
                    <input className="input w-full" placeholder="e.g. 302A or ICU-3" value={form.room_number}
                      onChange={e => set('room_number', e.target.value)} />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-neutral-500 mb-1">Reason for Admission</label>
                    <textarea className="input w-full h-20 resize-none" placeholder="e.g. Post-surgical recovery, chest pain, trauma..."
                      value={form.admission_reason} onChange={e => set('admission_reason', e.target.value)} />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-neutral-100 flex items-center justify-end gap-3 flex-shrink-0">
            <button type="button" onClick={onClose}
              className="px-5 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-colors">
              Cancel
            </button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 transition-colors disabled:opacity-60 flex items-center gap-2">
              {saving ? (
                <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Saving...</>
              ) : (
                <><UserPlus className="w-4 h-4" /> Register Patient</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Main Patients Page ────────────────────────────────────────────────────────
const Patients = () => {
  const [filters, setFilters] = useState({ search: '', department: '', status: '' });
  const [page, setPage]       = useState(1);
  const [selected, setSelected] = useState(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [refreshKey, setRefreshKey]     = useState(0);

  const { data: stats }    = useFetch(() => patientsAPI.getStats(), [refreshKey]);
  const { data, loading }  = useFetch(
    () => patientsAPI.getAll({ ...filters, page, limit: 15 }),
    [filters, page, refreshKey]
  );

  const { data: deptData }  = useFetch(() => departmentsAPI.getAll(), []);
  const departments = deptData?.data || deptData || [];

  const { data: doctorData } = useFetch(() => doctorsAPI.getAll({ status: 'active' }), []);
  const doctors = Array.isArray(doctorData) ? doctorData : [];

  const handleFilter = (key, val) => { setFilters(f => ({ ...f, [key]: val })); setPage(1); };
  const resetFilters = () => { setFilters({ search: '', department: '', status: '' }); setPage(1); };
  const handlePatientAdded = () => setRefreshKey(k => k + 1);

  const patients   = data?.data || [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard title="Total Patients"    value={stats?.summary?.total}           icon={Users}          color="primary"
          onClick={() => handleFilter('status', '')} />
        <StatCard title="Currently Admitted" value={stats?.summary?.active}         icon={Bed}            color="success"
          subtitle="In hospital now"
          onClick={() => handleFilter('status', 'active')} />
        <StatCard title="Critical"           value={stats?.summary?.critical}       icon={AlertTriangle}  color="danger"
          subtitle="Admitted + critical status"
          onClick={() => handleFilter('status', 'critical')} />
        <StatCard title="Discharged Today"   value={stats?.summary?.discharged_today} icon={UserMinus}   color="neutral"
          onClick={() => handleFilter('status', 'discharged')} />
      </div>

      {/* Filters */}
      <FilterBar filters={filters} onReset={resetFilters}>
        <FilterInput
          value={filters.search}
          onChange={(v) => handleFilter('search', v)}
          placeholder="Search by name or MRN..."
        />
        <FilterSelect label="Department" value={filters.department}
          onChange={(v) => handleFilter('department', v)} options={DEPARTMENTS} />
        <FilterSelect label="Status" value={filters.status}
          onChange={(v) => handleFilter('status', v)}
          options={STATUSES.map(s => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />
      </FilterBar>

      {/* Table */}
      <div className="card p-0 overflow-hidden">
        <div className="px-6 py-4 border-b border-neutral-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-neutral-900">Patient Registry</h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 font-medium">Inpatient = admitted stay</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-600 font-medium">Outpatient = same-day visit</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-neutral-500">{pagination?.total?.toLocaleString() || 0} patients</span>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Add Patient
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-neutral-50 border-b border-neutral-100">
              <tr>
                {['MRN', 'Patient Name', 'Age / Gender', 'Visit Type', 'Department', 'Status', 'Admitted / Last Visit'].map(h => (
                  <th key={h} className="table-header text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-neutral-50">
                    {Array.from({ length: 7 }).map((_, j) => (
                      <td key={j} className="table-cell"><div className="skeleton h-4 rounded w-24" /></td>
                    ))}
                  </tr>
                ))
              ) : patients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-neutral-400 text-sm">
                    No patients found matching your filters
                  </td>
                </tr>
              ) : (
                patients.map((p) => {
                  const isInpatient = p.visit_kind === 'inpatient';
                  const los = isInpatient && p.admitted_at && p.discharged_at
                    ? differenceInDays(new Date(p.discharged_at), new Date(p.admitted_at))
                    : null;
                  return (
                    <tr
                      key={p.id}
                      className={`table-row cursor-pointer select-none ${selected?.id === p.id ? 'bg-primary-50' : ''}`}
                      onClick={() => setSelected(p)}
                    >
                      <td className="table-cell">
                        <span className="font-mono text-xs text-neutral-500">{p.mrn}</span>
                      </td>
                      <td className="table-cell">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-xs font-bold flex-shrink-0">
                            {p.first_name?.charAt(0)}{p.last_name?.charAt(0)}
                          </div>
                          <span className="font-medium text-neutral-900">{p.first_name} {p.last_name}</span>
                        </div>
                      </td>
                      <td className="table-cell text-neutral-600">
                        {p.date_of_birth ? differenceInYears(new Date(), new Date(p.date_of_birth)) : '—'}y · {p.gender}
                      </td>
                      <td className="table-cell">
                        {isInpatient ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                            <Bed className="w-3 h-3" /> Inpatient
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-600">
                            Outpatient
                          </span>
                        )}
                      </td>
                      <td className="table-cell">
                        <span className="badge badge-blue">{p.dept_code || p.department || '—'}</span>
                      </td>
                      <td className="table-cell">{statusBadge(p.status)}</td>
                      <td className="table-cell text-neutral-500 text-xs">
                        {isInpatient ? (
                          <div>
                            <p>{p.admitted_at ? format(new Date(p.admitted_at), 'MMM dd, yyyy') : '—'}</p>
                            {p.discharged_at ? (
                              <p className="text-neutral-400">→ {format(new Date(p.discharged_at), 'MMM dd, yyyy')}
                                {los !== null ? ` (${los}d)` : ''}
                              </p>
                            ) : (
                              <p className="text-warning-600 font-medium">Still admitted</p>
                            )}
                          </div>
                        ) : (
                          p.last_visit_date
                            ? format(new Date(p.last_visit_date), 'MMM dd, yyyy')
                            : '—'
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {pagination && pagination.pages > 1 && (
          <div className="px-6 py-4 border-t border-neutral-100 flex items-center justify-between">
            <p className="text-sm text-neutral-500">
              Page {pagination.page} of {pagination.pages} · {pagination.total} results
            </p>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={pagination.page === 1}
                className="btn-secondary p-1.5 disabled:opacity-40">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={() => setPage(p => Math.min(pagination.pages, p + 1))} disabled={pagination.page === pagination.pages}
                className="btn-secondary p-1.5 disabled:opacity-40">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Department breakdown */}
      {stats?.byDepartment && (
        <div className="card">
          <h3 className="font-semibold text-neutral-900 mb-4">Patients by Department</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {stats.byDepartment.map((d) => (
              <div
                key={d.department}
                className="p-4 bg-neutral-50 rounded-xl border border-neutral-100 cursor-pointer hover:border-primary-200 hover:bg-primary-50 transition-colors"
                onClick={() => handleFilter('department', d.department)}
              >
                <p className="text-xs font-semibold text-neutral-500 truncate">{d.department}</p>
                <p className="text-2xl font-bold text-neutral-900 mt-1">{d.count}</p>
                {parseInt(d.critical) > 0 && (
                  <p className="text-xs text-danger-600 mt-0.5">{d.critical} critical</p>
                )}
                {parseInt(d.currently_admitted) > 0 && (
                  <p className="text-xs text-blue-600 mt-0.5">{d.currently_admitted} admitted</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {selected && (
        <PatientDetail
          patient={selected}
          onClose={() => setSelected(null)}
          onDischarge={() => { setSelected(null); setRefreshKey(k => k + 1); }}
        />
      )}

      {showAddModal && (
        <AddPatientModal
          departments={departments}
          doctors={doctors}
          onClose={() => setShowAddModal(false)}
          onSuccess={handlePatientAdded}
        />
      )}
    </div>
  );
};

export default Patients;
