import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000
});

// Attach token to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Auth
export const authAPI = {
  login: (data) => api.post('/auth/login', data),
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  changePassword: (data) => api.put('/auth/change-password', data)
};

// Reports / KPIs
export const reportsAPI = {
  getKPIs: () => api.get('/reports/kpis'),
  getFlow: (params) => api.get('/reports/flow', { params }),
  getDepartments: () => api.get('/reports/departments')
};

// Patients
export const patientsAPI = {
  getAll:    (params)     => api.get('/patients', { params }),
  getOne:    (id)         => api.get(`/patients/${id}`),
  getStats:  ()           => api.get('/patients/stats'),
  create:    (data)       => api.post('/patients', data),
  discharge: (id, data)   => api.patch(`/patients/${id}/discharge`, data)
};

// Appointments
export const appointmentsAPI = {
  getAll:   (params) => api.get('/appointments', { params }),
  getStats: (params) => api.get('/appointments/stats', { params }),
  create:   (data)   => api.post('/appointments', data)
};

// Doctors
export const doctorsAPI = {
  getAll: (params) => api.get('/doctors', { params }),
  getOne: (id) => api.get(`/doctors/${id}`),
  getStats: () => api.get('/doctors/stats')
};

// Departments
export const departmentsAPI = {
  getAll: () => api.get('/departments')
};

// Notifications
export const notificationsAPI = {
  getAll: () => api.get('/notifications')
};

// Resources
export const resourcesAPI = {
  getAll: (params) => api.get('/resources', { params }),
  getSummary: () => api.get('/resources/summary')
};

// Billing
export const billingAPI = {
  getAll:   (params) => api.get('/billing', { params }),
  getStats: ()       => api.get('/billing/stats'),
  create:   (data)   => api.post('/billing', data),
  markPaid: (id, data) => api.patch(`/billing/${id}/pay`, data)
};

// Lab
export const labAPI = {
  getCatalog:   ()       => api.get('/lab/catalog'),
  getOrders:    (params) => api.get('/lab/orders', { params }),
  getStats:     ()       => api.get('/lab/orders/stats'),
  getOrder:     (id)     => api.get(`/lab/orders/${id}`),
  createOrder:  (data)   => api.post('/lab/orders', data),
  enterResults: (id, data) => api.post(`/lab/orders/${id}/results`, data),
  updateStatus: (id, data) => api.patch(`/lab/orders/${id}/status`, data)
};

// Pharmacy
export const pharmacyAPI = {
  getDrugs:         (params) => api.get('/pharmacy/drugs', { params }),
  getDrugStats:     ()       => api.get('/pharmacy/drugs/stats'),
  updateStock:      (id, data) => api.patch(`/pharmacy/drugs/${id}/stock`, data),
  getPrescriptions: (params) => api.get('/pharmacy/prescriptions', { params }),
  createPrescription: (data) => api.post('/pharmacy/prescriptions', data),
  dispense:         (id)     => api.post(`/pharmacy/prescriptions/${id}/dispense`)
};

// ICU
export const icuAPI = {
  getBeds:    (params) => api.get('/icu', { params }),
  getStats:   ()       => api.get('/icu/stats'),
  assignBed:  (id, data) => api.post(`/icu/${id}/assign`, data),
  releaseBed: (id)     => api.post(`/icu/${id}/release`),
  updateStatus: (id, data) => api.patch(`/icu/${id}/status`, data)
};

// OT
export const otAPI = {
  getRooms:       ()       => api.get('/ot/rooms'),
  getSchedules:   (params) => api.get('/ot/schedules', { params }),
  getStats:       ()       => api.get('/ot/stats'),
  createSchedule: (data)   => api.post('/ot/schedules', data),
  updateStatus:   (id, data) => api.patch(`/ot/schedules/${id}/status`, data)
};

export default api;
