import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { Bell, Search, RefreshCw, Clock, AlertTriangle, UserPlus, LogOut, Calendar, X } from 'lucide-react';
import { format } from 'date-fns';
import { useAuth } from '../../context/AuthContext';
import { notificationsAPI } from '../../services/api';

const pageTitles = {
  '/':            { title: 'Dashboard',    subtitle: 'Real-time hospital operations overview' },
  '/patients':    { title: 'Patients',     subtitle: 'Patient registry and status management' },
  '/appointments':{ title: 'Appointments', subtitle: 'Schedule and appointment analytics' },
  '/resources':   { title: 'Resources',    subtitle: 'Beds, equipment, and staff utilization' },
  '/reports':     { title: 'Reports',      subtitle: 'Metrics, trends, and downloadable reports' },
  '/doctors':     { title: 'Doctors',      subtitle: 'Doctor registry, patient history, and visit analytics' },
  '/billing':     { title: 'Billing',      subtitle: 'Invoices, payments, and revenue tracking' },
  '/lab':         { title: 'Lab',          subtitle: 'Test orders, results, and diagnostics' },
  '/pharmacy':    { title: 'Pharmacy',     subtitle: 'Drug inventory and prescription management' },
  '/icu':         { title: 'ICU',          subtitle: 'Intensive Care Unit bed management' },
  '/ot':          { title: 'OT',           subtitle: 'Operation Theatre scheduling and management' },
};

const TYPE_CONFIG = {
  critical:    { icon: AlertTriangle, bg: 'bg-red-50',    iconColor: 'text-red-500',    dot: 'bg-red-500'    },
  admission:   { icon: UserPlus,      bg: 'bg-blue-50',   iconColor: 'text-blue-500',   dot: 'bg-blue-500'   },
  discharge:   { icon: LogOut,        bg: 'bg-green-50',  iconColor: 'text-green-500',  dot: 'bg-green-500'  },
  appointment: { icon: Calendar,      bg: 'bg-purple-50', iconColor: 'text-purple-500', dot: 'bg-purple-500' },
};

const NotificationPanel = ({ onClose }) => {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  useEffect(() => {
    setLoading(true);
    notificationsAPI.getAll()
      .then(res => {
        const payload = res.data?.data ?? res.data;
        setData(payload);
      })
      .catch(() => setError('Could not load notifications'))
      .finally(() => setLoading(false));
  }, []);

  const notifications = data?.notifications ?? [];

  return (
    <div className="absolute right-0 top-10 w-80 bg-white rounded-xl shadow-xl border border-neutral-100 z-50 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-100 bg-neutral-50">
        <div className="flex items-center gap-2">
          <Bell className="w-4 h-4 text-neutral-600" />
          <span className="text-sm font-semibold text-neutral-800">Notifications</span>
          {data?.unread > 0 && (
            <span className="text-xs bg-red-500 text-white rounded-full px-1.5 py-0.5 font-medium">
              {data.unread}
            </span>
          )}
        </div>
        <button onClick={onClose} className="text-neutral-400 hover:text-neutral-600 transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="max-h-96 overflow-y-auto">
        {loading && (
          <div className="p-4 space-y-3">
            {[1,2,3].map(i => (
              <div key={i} className="flex gap-3 animate-pulse">
                <div className="w-8 h-8 rounded-lg bg-neutral-100 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 bg-neutral-100 rounded w-3/4" />
                  <div className="h-2.5 bg-neutral-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="p-6 text-center text-sm text-red-500">{error}</div>
        )}

        {!loading && !error && notifications.length === 0 && (
          <div className="p-6 text-center text-sm text-neutral-400">
            <Bell className="w-8 h-8 mx-auto mb-2 text-neutral-200" />
            No notifications right now
          </div>
        )}

        {!loading && !error && notifications.map((n, i) => {
          const cfg = TYPE_CONFIG[n.type] ?? TYPE_CONFIG.appointment;
          const Icon = cfg.icon;
          return (
            <div key={i} className={`flex gap-3 px-4 py-3 border-b border-neutral-50 hover:bg-neutral-50 transition-colors ${cfg.bg}`}>
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-white shadow-sm`}>
                <Icon className={`w-4 h-4 ${cfg.iconColor}`} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-neutral-800 truncate">{n.title}</p>
                <p className="text-xs text-neutral-500 truncate">{n.body}</p>
              </div>
              <span className="text-xs text-neutral-400 shrink-0 mt-0.5">{n.time}</span>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      {!loading && notifications.length > 0 && (
        <div className="px-4 py-2.5 bg-neutral-50 border-t border-neutral-100 text-center">
          <p className="text-xs text-neutral-400">Critical patients · Admissions · Discharges · Appointments</p>
        </div>
      )}
    </div>
  );
};

const Header = ({ onRefresh, loading }) => {
  const location  = useLocation();
  const { user }  = useAuth();
  const pageInfo  = pageTitles[location.pathname] || pageTitles['/'];
  const [time, setTime]             = useState(new Date());
  const [showNotif, setShowNotif]   = useState(false);
  const [unread, setUnread]         = useState(0);
  const panelRef                    = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch unread count for badge
  useEffect(() => {
    notificationsAPI.getAll()
      .then(res => {
        const payload = res.data?.data ?? res.data;
        setUnread(payload?.unread ?? 0);
      })
      .catch(() => {});
  }, []);

  // Click outside to close
  useEffect(() => {
    if (!showNotif) return;
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setShowNotif(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showNotif]);

  return (
    <header className="h-16 bg-white border-b border-neutral-100 flex items-center justify-between px-6 sticky top-0 z-20">
      {/* Left: Page title */}
      <div>
        <h1 className="text-lg font-semibold text-neutral-900 leading-none">{pageInfo.title}</h1>
        <p className="text-xs text-neutral-500 mt-0.5">{pageInfo.subtitle}</p>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-3">
        {/* Live clock */}
        <div className="hidden md:flex items-center gap-1.5 text-xs text-neutral-500 bg-neutral-50 px-3 py-1.5 rounded-lg border border-neutral-100">
          <Clock className="w-3 h-3" />
          <span className="font-mono">{format(time, 'HH:mm:ss')}</span>
          <span className="text-neutral-400">|</span>
          <span>{format(time, 'MMM dd, yyyy')}</span>
        </div>

        {/* Refresh */}
        <button
          onClick={onRefresh}
          className="w-8 h-8 flex items-center justify-center rounded-lg text-neutral-500
                     hover:bg-neutral-100 hover:text-neutral-700 transition-colors"
          title="Refresh data"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>

        {/* Notifications */}
        <div className="relative" ref={panelRef}>
          <button
            onClick={() => { setShowNotif(v => !v); setUnread(0); }}
            className="relative w-8 h-8 flex items-center justify-center rounded-lg text-neutral-500
                       hover:bg-neutral-100 hover:text-neutral-700 transition-colors"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            {unread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-red-500 text-white text-[10px]
                               font-bold rounded-full flex items-center justify-center px-0.5">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </button>

          {showNotif && <NotificationPanel onClose={() => setShowNotif(false)} />}
        </div>

        {/* User avatar */}
        <div className="flex items-center gap-2 pl-2 border-l border-neutral-100">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center">
            <span className="text-white text-xs font-bold">
              {user?.name?.charAt(0).toUpperCase()}
            </span>
          </div>
          <span className="hidden md:block text-sm font-medium text-neutral-700">{user?.name?.split(' ')[0]}</span>
        </div>
      </div>
    </header>
  );
};

export default Header;
