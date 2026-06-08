import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Patients from './pages/Patients';
import Appointments from './pages/Appointments';
import Resources from './pages/Resources';
import Reports from './pages/Reports';
import Doctors from './pages/Doctors';
import Billing from './pages/Billing';
import Lab from './pages/Lab';
import Pharmacy from './pages/Pharmacy';
import ICU from './pages/ICU';
import OT from './pages/OT';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-primary-200 border-t-primary-600 animate-spin" />
          <p className="text-sm text-neutral-500">Loading...</p>
        </div>
      </div>
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

const App = () => {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/*"
          element={
            <ProtectedRoute>
              <Layout>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/patients" element={<Patients />} />
                  <Route path="/appointments" element={<Appointments />} />
                  <Route path="/resources" element={<Resources />} />
                  <Route path="/reports"      element={<Reports />} />
                  <Route path="/doctors"      element={<Doctors />} />
                  <Route path="/billing"      element={<Billing />} />
                  <Route path="/lab"          element={<Lab />} />
                  <Route path="/pharmacy"     element={<Pharmacy />} />
                  <Route path="/icu"          element={<ICU />} />
                  <Route path="/ot"           element={<OT />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Layout>
            </ProtectedRoute>
          }
        />
      </Routes>
    </AuthProvider>
  );
};

export default App;
