import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, Calendar, Activity, FileBarChart,
  ChevronLeft, ChevronRight, Heart, LogOut, Stethoscope,
  Receipt, FlaskConical, Pill, BedDouble, Scissors
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { path: '/',            icon: LayoutDashboard, label: 'Dashboard'    },
  { path: '/patients',    icon: Users,           label: 'Patients'     },
  { path: '/appointments',icon: Calendar,        label: 'Appointments' },
  { path: '/doctors',     icon: Stethoscope,     label: 'Doctors'      },
  { path: '/billing',     icon: Receipt,         label: 'Billing'      },
  { path: '/lab',         icon: FlaskConical,    label: 'Lab'          },
  { path: '/pharmacy',    icon: Pill,            label: 'Pharmacy'     },
  { path: '/icu',         icon: BedDouble,       label: 'ICU'          },
  { path: '/ot',          icon: Scissors,        label: 'OT'           },
  { path: '/resources',   icon: Activity,        label: 'Resources'    },
  { path: '/reports',     icon: FileBarChart,    label: 'Reports'      },
];

const LogoutConfirmModal = ({ onConfirm, onCancel }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center">
    <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onCancel} />
    <div className="relative bg-white rounded-2xl shadow-2xl p-6 w-80 mx-4">
      <div className="w-12 h-12 bg-danger-50 rounded-xl flex items-center justify-center mx-auto mb-4">
        <LogOut className="w-5 h-5 text-danger-600" />
      </div>
      <h3 className="text-base font-semibold text-neutral-900 text-center">Sign out?</h3>
      <p className="text-sm text-neutral-500 text-center mt-1 mb-5">You'll need to sign in again to access the dashboard.</p>
      <div className="flex gap-3">
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-2 rounded-lg border border-neutral-200 text-sm font-medium text-neutral-700 hover:bg-neutral-50 transition-colors"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          className="flex-1 px-4 py-2 rounded-lg bg-danger-600 text-sm font-medium text-white hover:bg-danger-700 transition-colors"
        >
          Sign out
        </button>
      </div>
    </div>
  </div>
);

const Sidebar = ({ collapsed, onToggle }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const roleColors = {
    admin: 'bg-danger-50 text-danger-600',
    manager: 'bg-warning-50 text-warning-600',
    staff: 'bg-success-50 text-success-600'
  };

  return (
    <aside
      className={`
        fixed left-0 top-0 h-full z-30 flex flex-col
        bg-white border-r border-neutral-100 shadow-sidebar
        transition-all duration-300 ease-in-out
        ${collapsed ? 'w-16' : 'w-64'}
      `}
    >
      {/* Logo */}
      <div className={`flex items-center h-16 px-4 border-b border-neutral-100 ${collapsed ? 'justify-center' : 'gap-3'}`}>
        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center flex-shrink-0">
          <Heart className="w-4 h-4 text-white" />
        </div>
        {!collapsed && (
          <div>
            <p className="font-bold text-sm text-neutral-900 leading-none">MedOps</p>
            <p className="text-xs text-neutral-400 mt-0.5">Dashboard</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-1">
        {!collapsed && (
          <p className="text-xs font-semibold text-neutral-400 uppercase tracking-wider px-2 mb-3">
            Main Menu
          </p>
        )}
        {navItems.map(({ path, icon: Icon, label }) => {
          const isActive = path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);
          return (
            <NavLink
              key={path}
              to={path}
              className={`
                flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                transition-all duration-150 cursor-pointer group relative
                ${isActive
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'}
              `}
              title={collapsed ? label : ''}
            >
              <Icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-primary-600' : 'text-neutral-500 group-hover:text-neutral-700'}`} />
              {!collapsed && <span>{label}</span>}
              {isActive && !collapsed && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-primary-500" />
              )}
              {collapsed && (
                <div className="absolute left-full ml-2 px-2 py-1 bg-neutral-800 text-white text-xs rounded
                                opacity-0 group-hover:opacity-100 pointer-events-none whitespace-nowrap transition-opacity">
                  {label}
                </div>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* User section */}
      <div className="border-t border-neutral-100 p-3 space-y-1">
        {!collapsed ? (
          <div className="flex items-center gap-3 px-2 py-2 mb-1">
            <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center flex-shrink-0">
              <span className="text-primary-700 text-xs font-bold">
                {user?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-neutral-900 truncate">{user?.name}</p>
              <span className={`text-xs px-1.5 py-0.5 rounded-full font-medium ${roleColors[user?.role]}`}>
                {user?.role}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex justify-center mb-1">
            <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
              <span className="text-primary-700 text-xs font-bold">
                {user?.name?.charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        )}

        <button
          onClick={() => setShowLogoutModal(true)}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-neutral-600
                     hover:bg-danger-50 hover:text-danger-600 transition-colors group
                     ${collapsed ? 'justify-center' : ''}`}
          title={collapsed ? 'Logout' : ''}
        >
          <LogOut className="w-4 h-4 flex-shrink-0" />
          {!collapsed && 'Logout'}
        </button>
      </div>

      {showLogoutModal && (
        <LogoutConfirmModal
          onConfirm={logout}
          onCancel={() => setShowLogoutModal(false)}
        />
      )}

      {/* Collapse toggle */}
      <button
        onClick={onToggle}
        className="absolute -right-3 top-20 w-6 h-6 bg-white border border-neutral-200
                   rounded-full flex items-center justify-center shadow-sm
                   hover:bg-neutral-50 transition-colors z-10"
      >
        {collapsed
          ? <ChevronRight className="w-3 h-3 text-neutral-500" />
          : <ChevronLeft className="w-3 h-3 text-neutral-500" />}
      </button>
    </aside>
  );
};

export default Sidebar;
