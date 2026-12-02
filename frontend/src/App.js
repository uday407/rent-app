import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PublicBrowsePage from './pages/PublicBrowsePage';
import TenantDashboard from './pages/TenantDashboard';
import LandlordDashboard from './pages/LandlordDashboard';
import AdminDashboard from './pages/AdminDashboard';
import AgentDashboard from './pages/AgentDashboard';
import LegalPoliciesPage from './pages/LegalPoliciesPage';
import ErrorBoundary from './components/ErrorBoundary';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ textAlign: 'center', marginTop: 100 }}>Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) return <Navigate to="/login" replace />;
  return children;
};

const HomeRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ textAlign: 'center', marginTop: 100 }}>Loading...</div>;
  if (!user) return <PublicBrowsePage />;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  if (user.role === 'LANDLORD') return <Navigate to="/landlord" replace />;
  if (user.role === 'FIELD_AGENT') return <Navigate to="/agent" replace />;
  return <Navigate to="/tenant" replace />;
};

function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomeRedirect />} />
            <Route path="/explore" element={<PublicBrowsePage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/legal" element={<LegalPoliciesPage />} />
            <Route path="/terms" element={<LegalPoliciesPage defaultSection="terms" />} />
            <Route path="/privacy" element={<LegalPoliciesPage defaultSection="privacy" />} />
            <Route path="/refund-policy" element={<LegalPoliciesPage defaultSection="refund" />} />

            <Route path="/tenant" element={<ProtectedRoute allowedRoles={['TENANT']}><TenantDashboard /></ProtectedRoute>} />
            <Route path="/landlord" element={<ProtectedRoute allowedRoles={['LANDLORD']}><LandlordDashboard /></ProtectedRoute>} />
            <Route path="/agent" element={<ProtectedRoute allowedRoles={['FIELD_AGENT']}><AgentDashboard /></ProtectedRoute>} />
            <Route path="/admin" element={<ProtectedRoute allowedRoles={['ADMIN']}><AdminDashboard /></ProtectedRoute>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}

export default App;
