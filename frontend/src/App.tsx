import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import { ActivityProvider } from './contexts/ActivityContext';
import Navigation from './components/Navigation';
import Sidebar from './components/Sidebar';
import RightSidebar from './components/RightSidebar';
import Dashboard from './components/Dashboard';
import Services from './components/Services';
import Configurations from './components/Configurations';
import Connections from './components/Connections';
import SalesforceCallback from './components/SalesforceCallback';
import LoginForm from './components/auth/LoginForm';
import RegisterForm from './components/auth/RegisterForm';
import ForgotPasswordForm from './components/auth/ForgotPasswordForm';
import ResetPasswordForm from './components/auth/ResetPasswordForm';
import { Container, Box, Typography } from '@mui/material';

// Auth layout wrapper component
const AuthLayout = ({ children }: { children: React.ReactNode }) => (
  <Container maxWidth="sm">
    <Box sx={{ 
      minHeight: '100vh', 
      display: 'flex', 
      flexDirection: 'column', 
      justifyContent: 'center',
      py: 4
    }}>
      <Box sx={{ textAlign: 'center', mb: 4 }}>
        <Typography variant="h3" component="h1" gutterBottom>
          🚀 Turnkey Platform
        </Typography>
        <Typography variant="subtitle1" color="text.secondary">
          Serverless Microservices Architecture
        </Typography>
      </Box>
      {children}
    </Box>
  </Container>
);

function App() {
  const { user } = useAuth();

  return (
    <Router>
      <ActivityProvider>
        <div>
          {user ? (
          // Authenticated routes with fixed top nav and sidebar
          <>
            <Navigation />
            <Box sx={{ display: 'flex' }}>
              <Sidebar />
              <Box 
                component="main" 
                sx={{ 
                  flexGrow: 1, 
                  pl: 2, // Reduced left padding
                  pr: 2, // Reduced right padding for right sidebar
                  py: 2,
                  pt: 10, // Padding top to account for fixed header
                  minHeight: '100vh',
                  bgcolor: 'grey.50',
                }}
              >
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/connections" element={<Connections />} />
                  <Route path="/connections/salesforce/callback" element={<SalesforceCallback />} />
                  <Route path="/services" element={<Services />} />
                  <Route path="/configurations" element={<Configurations />} />
                </Routes>
              </Box>
              <RightSidebar />
            </Box>
          </>
        ) : (
          // Unauthenticated routes with proper routing
          <Routes>
            <Route path="/" element={
              <AuthLayout>
                <LoginForm />
              </AuthLayout>
            } />
            <Route path="/register" element={
              <AuthLayout>
                <RegisterForm />
              </AuthLayout>
            } />
            <Route path="/forgot-password" element={
              <AuthLayout>
                <ForgotPasswordForm />
              </AuthLayout>
            } />
            <Route path="/reset-password" element={
              <AuthLayout>
                <ResetPasswordForm />
              </AuthLayout>
            } />
          </Routes>
        )}
        </div>
      </ActivityProvider>
    </Router>
  );
}

export default App;