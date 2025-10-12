import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Box, CircularProgress, Typography, Alert } from '@mui/material';
import axios from 'axios';
import { useActivity } from '../contexts/ActivityContext';

const SalesforceCallback: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addActivity } = useActivity();
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [message, setMessage] = useState('Completing authorization...');
  const processingRef = useRef(false);
  const [showContent, setShowContent] = useState(false);

  useEffect(() => {
    // Prevent double execution in React StrictMode
    if (processingRef.current) return;
    processingRef.current = true;

    const handleCallback = async () => {
      try {
        // Small delay to ensure clean render
        await new Promise(resolve => setTimeout(resolve, 100));
        setShowContent(true);

        const error = searchParams.get('error');
        const errorDescription = searchParams.get('error_description');

        // Check for errors from Salesforce
        if (error) {
          setStatus('error');
          setMessage(`Salesforce error: ${errorDescription || error}`);
          setTimeout(() => navigate('/connections'), 5000);
          return;
        }

        const code = searchParams.get('code');
        const state = searchParams.get('state');

        // Validate required parameters
        if (!code || !state) {
          setStatus('error');
          setMessage('Missing authorization code or state parameter');
          setTimeout(() => navigate('/connections'), 5000);
          return;
        }

        // Get connection ID from localStorage
        const connectionId = localStorage.getItem('pendingConnectionId');
        
        if (!connectionId) {
          setStatus('error');
          setMessage('Connection ID not found. Please try creating the connection again.');
          setTimeout(() => navigate('/connections'), 5000);
          return;
        }

        const token = localStorage.getItem('token');
        
        // Update message to show we're contacting the server
        setMessage('Exchanging authorization code for access tokens...');
        
        // Send the authorization code to the backend
        const response = await axios.post(
          `http://localhost:4005/api/salesforce/connections/${connectionId}/callback`,
          { code, state, connectionId },
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (response.data.success) {
          setStatus('success');
          setMessage('Authorization successful! Redirecting...');
          
          // Add activity for successful authorization
          addActivity('Salesforce connection authorized successfully', 'connection');
          
          localStorage.removeItem('pendingConnectionId');
          setTimeout(() => navigate('/connections'), 2000);
        } else {
          setStatus('error');
          setMessage(response.data.message || 'Failed to complete authorization');
          setTimeout(() => navigate('/connections'), 5000);
        }
      } catch (error: any) {
        console.error('Callback error:', error);
        setStatus('error');
        setMessage(error.response?.data?.message || 'Failed to complete authorization');
        setTimeout(() => navigate('/connections'), 5000);
      }
    };

    handleCallback();
  }, [searchParams, navigate]);

  // Don't render anything until we're ready
  if (!showContent) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          p: 3
        }}
      >
        <CircularProgress size={60} sx={{ mb: 3 }} />
        <Typography variant="h5" gutterBottom>
          Completing Authorization
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Please wait...
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        p: 3
      }}
    >
      {status === 'processing' && (
        <>
          <CircularProgress size={60} sx={{ mb: 3 }} />
          <Typography variant="h5" gutterBottom>
            Completing Authorization
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {message}
          </Typography>
        </>
      )}

      {status === 'success' && (
        <Alert severity="success" sx={{ maxWidth: 600 }}>
          <Typography variant="h6" gutterBottom>
            Success!
          </Typography>
          <Typography variant="body2">
            {message}
          </Typography>
        </Alert>
      )}

      {status === 'error' && (
        <Alert severity="error" sx={{ maxWidth: 600 }}>
          <Typography variant="h6" gutterBottom>
            Authorization Failed
          </Typography>
          <Typography variant="body2">
            {message}
          </Typography>
        </Alert>
      )}
    </Box>
  );
};

export default SalesforceCallback;
