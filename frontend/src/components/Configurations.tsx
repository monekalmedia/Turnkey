import React, { useState, useEffect } from 'react';
import {
  Container,
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  Switch,
  FormControlLabel,
  Button,
  Alert,
  Divider,
  TextField,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  ListItemSecondaryAction,
  Paper,
  Chip,
} from '@mui/material';
import {
  Security,
  Smartphone,
  Key,
  Shield,
  QrCode,
  CheckCircle,
  Warning,
  Settings,
  Notifications,
  Lock,
  Visibility,
  VisibilityOff,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

interface MFAConfig {
  enabled: boolean;
  method: 'totp' | 'sms' | null;
  backupCodes: string[];
  lastUsed: string | null;
}

export default function Configurations() {
  const { user } = useAuth();
  const [mfaConfig, setMfaConfig] = useState<MFAConfig>({
    enabled: false,
    method: null,
    backupCodes: [],
    lastUsed: null,
  });
  const [showQRDialog, setShowQRDialog] = useState(false);
  const [showBackupCodes, setShowBackupCodes] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [alert, setAlert] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Mock QR code data - in real implementation, this would come from backend
  const qrCodeData = `otpauth://totp/Turnkey%20Platform:${user?.email}?secret=JBSWY3DPEHPK3PXP&issuer=Turnkey%20Platform`;
  const mockBackupCodes = [
    '1234-5678', '2345-6789', '3456-7890', '4567-8901', 
    '5678-9012', '6789-0123', '7890-1234', '8901-2345'
  ];

  useEffect(() => {
    loadMFAConfig();
  }, []);

  const loadMFAConfig = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:4001/api/auth/mfa/status', {
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });
      
      if (response.ok) {
        const config = await response.json();
        setMfaConfig({
          enabled: config.enabled,
          method: config.method,
          backupCodes: config.backupCodes || [],
          lastUsed: config.lastUsed,
        });
      } else {
        // Fallback to mock data if API fails
        setMfaConfig({
          enabled: false,
          method: null,
          backupCodes: [],
          lastUsed: null,
        });
      }
    } catch (error) {
      console.error('Failed to load MFA config:', error);
      // Fallback to mock data
      setMfaConfig({
        enabled: false,
        method: null,
        backupCodes: [],
        lastUsed: null,
      });
    }
  };

  const handleMFAToggle = async (enabled: boolean) => {
    if (enabled) {
      setShowQRDialog(true);
    } else {
      await disableMFA();
    }
  };

  const enableMFA = async () => {
    if (!verificationCode) {
      setAlert({ type: 'error', message: 'Please enter the verification code from your authenticator app' });
      return;
    }

    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:4001/api/auth/mfa/enable', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ code: verificationCode })
      });

      const data = await response.json();

      if (response.ok) {
        setMfaConfig({
          enabled: true,
          method: 'totp',
          backupCodes: data.backupCodes || mockBackupCodes,
          lastUsed: null,
        });

        setShowQRDialog(false);
        setVerificationCode('');
        setAlert({ type: 'success', message: 'Multi-factor authentication has been enabled successfully!' });
      } else {
        setAlert({ type: 'error', message: data.message || 'Failed to enable MFA. Please try again.' });
      }
    } catch (error) {
      setAlert({ type: 'error', message: 'Failed to enable MFA. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const disableMFA = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:4001/api/auth/mfa/disable', { 
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setMfaConfig({
          enabled: false,
          method: null,
          backupCodes: [],
          lastUsed: null,
        });

        setAlert({ type: 'info', message: 'Multi-factor authentication has been disabled.' });
      } else {
        const data = await response.json();
        setAlert({ type: 'error', message: data.message || 'Failed to disable MFA. Please try again.' });
      }
    } catch (error) {
      setAlert({ type: 'error', message: 'Failed to disable MFA. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const generateNewBackupCodes = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:4001/api/auth/mfa/backup-codes/regenerate', { 
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setMfaConfig(prev => ({
          ...prev,
          backupCodes: data.backupCodes || mockBackupCodes,
        }));

        setAlert({ type: 'success', message: 'New backup codes have been generated. Please save them securely.' });
      } else {
        const errorData = await response.json();
        setAlert({ type: 'error', message: errorData.message || 'Failed to generate new backup codes.' });
      }
    } catch (error) {
      setAlert({ type: 'error', message: 'Failed to generate new backup codes.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Security Configurations
        </Typography>
        <Typography variant="subtitle1" color="text.secondary">
          Manage your account security settings and preferences.
        </Typography>
      </Box>

      {alert && (
        <Alert 
          severity={alert.type} 
          sx={{ mb: 3 }}
          onClose={() => setAlert(null)}
        >
          {alert.message}
        </Alert>
      )}

      <Grid container spacing={3}>
        {/* Multi-Factor Authentication */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <Shield color="primary" sx={{ mr: 2 }} />
                <Box>
                  <Typography variant="h6">Multi-Factor Authentication</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Add an extra layer of security to your account
                  </Typography>
                </Box>
              </Box>

              <List>
                <ListItem>
                  <ListItemIcon>
                    <Smartphone />
                  </ListItemIcon>
                  <ListItemText
                    primary="Authenticator App (TOTP)"
                    secondary={
                      mfaConfig.enabled 
                        ? `Enabled • Last used: ${mfaConfig.lastUsed || 'Never'}`
                        : "Use apps like Google Authenticator or Authy"
                    }
                  />
                  <ListItemSecondaryAction>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={mfaConfig.enabled}
                          onChange={(e) => handleMFAToggle(e.target.checked)}
                          disabled={loading}
                        />
                      }
                      label=""
                    />
                  </ListItemSecondaryAction>
                </ListItem>

                {mfaConfig.enabled && (
                  <>
                    <Divider />
                    <ListItem>
                      <ListItemIcon>
                        <Key />
                      </ListItemIcon>
                      <ListItemText
                        primary="Backup Codes"
                        secondary={`${mfaConfig.backupCodes.length} codes available`}
                      />
                      <ListItemSecondaryAction>
                        <Button
                          variant="outlined"
                          size="small"
                          onClick={() => setShowBackupCodes(!showBackupCodes)}
                          startIcon={showBackupCodes ? <VisibilityOff /> : <Visibility />}
                        >
                          {showBackupCodes ? 'Hide' : 'Show'}
                        </Button>
                      </ListItemSecondaryAction>
                    </ListItem>

                    {showBackupCodes && (
                      <ListItem>
                        <Box sx={{ width: '100%', ml: 6 }}>
                          <Alert severity="warning" sx={{ mb: 2 }}>
                            Save these backup codes in a secure location. Each code can only be used once.
                          </Alert>
                          <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
                            <Grid container spacing={1}>
                              {mfaConfig.backupCodes.map((code, index) => (
                                <Grid item xs={6} sm={3} key={index}>
                                  <Chip
                                    label={code}
                                    variant="outlined"
                                    sx={{ fontFamily: 'monospace', width: '100%' }}
                                  />
                                </Grid>
                              ))}
                            </Grid>
                          </Paper>
                          <Box sx={{ mt: 2 }}>
                            <Button
                              variant="outlined"
                              onClick={generateNewBackupCodes}
                              disabled={loading}
                            >
                              Generate New Codes
                            </Button>
                          </Box>
                        </Box>
                      </ListItem>
                    )}
                  </>
                )}
              </List>
            </CardContent>
          </Card>
        </Grid>

        {/* Security Preferences */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <Security color="primary" sx={{ mr: 2 }} />
                <Typography variant="h6">Security Preferences</Typography>
              </Box>

              <List>
                <ListItem>
                  <ListItemIcon>
                    <Lock />
                  </ListItemIcon>
                  <ListItemText
                    primary="Session Timeout"
                    secondary="Automatically log out after inactivity"
                  />
                  <ListItemSecondaryAction>
                    <FormControlLabel
                      control={<Switch defaultChecked />}
                      label=""
                    />
                  </ListItemSecondaryAction>
                </ListItem>

                <ListItem>
                  <ListItemIcon>
                    <Notifications />
                  </ListItemIcon>
                  <ListItemText
                    primary="Security Notifications"
                    secondary="Get notified of suspicious activity"
                  />
                  <ListItemSecondaryAction>
                    <FormControlLabel
                      control={<Switch defaultChecked />}
                      label=""
                    />
                  </ListItemSecondaryAction>
                </ListItem>
              </List>
            </CardContent>
          </Card>
        </Grid>

        {/* System Configuration */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
                <Settings color="primary" sx={{ mr: 2 }} />
                <Typography variant="h6">System Configuration</Typography>
              </Box>

              <List>
                <ListItem>
                  <ListItemText
                    primary="API Rate Limiting"
                    secondary="Current: 1000 requests/hour"
                  />
                  <ListItemSecondaryAction>
                    <Chip label="Active" color="success" size="small" />
                  </ListItemSecondaryAction>
                </ListItem>

                <ListItem>
                  <ListItemText
                    primary="Database Encryption"
                    secondary="AES-256 encryption at rest"
                  />
                  <ListItemSecondaryAction>
                    <Chip label="Enabled" color="success" size="small" />
                  </ListItemSecondaryAction>
                </ListItem>

                <ListItem>
                  <ListItemText
                    primary="Audit Logging"
                    secondary="Security events and API calls"
                  />
                  <ListItemSecondaryAction>
                    <Chip label="Active" color="success" size="small" />
                  </ListItemSecondaryAction>
                </ListItem>
              </List>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* MFA Setup Dialog */}
      <Dialog open={showQRDialog} onClose={() => setShowQRDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <QrCode sx={{ mr: 2 }} />
            Set up Multi-Factor Authentication
          </Box>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            Scan this QR code with your authenticator app, then enter the verification code below.
          </Typography>

          {/* Mock QR Code Display */}
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'center', 
            mb: 3,
            p: 2,
            bgcolor: 'grey.50',
            borderRadius: 1
          }}>
            <Box sx={{
              width: 200,
              height: 200,
              bgcolor: 'white',
              border: 2,
              borderColor: 'grey.300',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column'
            }}>
              <QrCode sx={{ fontSize: 60, color: 'grey.400' }} />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                QR Code
              </Typography>
            </Box>
          </Box>

          <Alert severity="info" sx={{ mb: 3 }}>
            Can't scan the QR code? Manually enter this secret key in your authenticator app:
            <Box sx={{ mt: 1, fontFamily: 'monospace', fontSize: '0.875rem', wordBreak: 'break-all' }}>
              JBSWY3DPEHPK3PXP
            </Box>
          </Alert>

          <TextField
            fullWidth
            label="Verification Code"
            value={verificationCode}
            onChange={(e) => setVerificationCode(e.target.value)}
            placeholder="Enter 6-digit code"
            inputProps={{ maxLength: 6 }}
            disabled={loading}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowQRDialog(false)} disabled={loading}>
            Cancel
          </Button>
          <Button 
            onClick={enableMFA} 
            variant="contained" 
            disabled={loading || !verificationCode}
          >
            {loading ? 'Verifying...' : 'Enable MFA'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
