import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';
import Navigation from './components/Navigation';
import Dashboard from './components/Dashboard';
import Utilities from './components/Utilities';
import Configurations from './components/Configurations';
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
      <div>
        {user ? (
          // Authenticated routes
          <>
            <Navigation />
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/utilities" element={<Utilities />} />
              <Route path="/configurations" element={<Configurations />} />
            </Routes>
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
    </Router>
  );
}

export default App;