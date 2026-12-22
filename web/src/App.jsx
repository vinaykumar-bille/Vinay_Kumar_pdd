import React, { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import ErrorBoundary from './components/ErrorBoundary';

// Eagerly loaded entry pages
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';

// Lazy-loaded portals and legal pages for faster initial bundle load
const PatientDashboard = lazy(() => import('./pages/PatientDashboard'));
const DoctorDashboard = lazy(() => import('./pages/DoctorDashboard'));
const ReceptionistDashboard = lazy(() => import('./pages/ReceptionistDashboard'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const TelehealthVideoRoom = lazy(() => import('./pages/TelehealthVideoRoom'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const TermsAndConditions = lazy(() => import('./pages/TermsAndConditions'));
const AboutUs = lazy(() => import('./pages/AboutUs'));
const ContactUs = lazy(() => import('./pages/ContactUs'));
const MedicalDisclaimer = lazy(() => import('./pages/MedicalDisclaimer'));

const RouteLoader = () => (
  <div className="min-h-screen bg-[#F5F7F9] flex items-center justify-center">
    <div className="text-center space-y-2">
      <div className="w-8 h-8 border-2 border-[#087F8C] border-t-transparent rounded-full animate-spin mx-auto" />
      <p className="text-xs font-medium text-slate-600">Loading MediFlow AI...</p>
    </div>
  </div>
);

export const App = () => {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <div className="min-h-screen bg-[#F5F7F9] flex flex-col justify-between">
          <Suspense fallback={<RouteLoader />}>
            <Routes>
          {/* Public Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms-and-conditions" element={<TermsAndConditions />} />
          <Route path="/about" element={<AboutUs />} />
          <Route path="/contact" element={<ContactUs />} />
          <Route path="/medical-disclaimer" element={<MedicalDisclaimer />} />

          {/* Secure Role-based Dashboards */}
          <Route 
            path="/patient-dashboard" 
            element={
              <ProtectedRoute allowedRoles={['PATIENT']}>
                <PatientDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/doctor-dashboard" 
            element={
              <ProtectedRoute allowedRoles={['DOCTOR']}>
                <DoctorDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/receptionist-dashboard" 
            element={
              <ProtectedRoute allowedRoles={['RECEPTIONIST']}>
                <ReceptionistDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/admin-dashboard" 
            element={
              <ProtectedRoute allowedRoles={['ADMIN']}>
                <AdminDashboard />
              </ProtectedRoute>
            } 
          />

          {/* Telehealth Video Consultation Room */}
          <Route 
            path="/telehealth-room/:appointmentId" 
            element={
              <ProtectedRoute allowedRoles={['PATIENT', 'DOCTOR']}>
                <TelehealthVideoRoom />
              </ProtectedRoute>
            } 
          />

          {/* Wildcard Fallback — 404 Not Found */}
          <Route path="*" element={<NotFound />} />
        </Routes>
          </Suspense>
      </div>
    </AuthProvider>
    </ErrorBoundary>
  );
};

export default App;
