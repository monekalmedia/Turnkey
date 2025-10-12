import React, { useState, useEffect } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  Button,
  Grid,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControlLabel,
  Switch,
  Alert,
  CircularProgress,
  IconButton,
  Menu,
  MenuItem,
  Snackbar
} from '@mui/material';
import {
  Add as AddIcon,
  MoreVert as MoreVertIcon,
  CheckCircle as CheckCircleIcon,
  Error as ErrorIcon,
  Schedule as ScheduleIcon,
  Refresh as RefreshIcon
} from '@mui/icons-material';
import axios from 'axios';
import { useActivity } from '../contexts/ActivityContext';

interface SalesforceConnection {
  id: string;
  name: string;
  instanceUrl?: string;
  userInfo?: {
    name: string;
    email: string;
    organization_id: string;
  };
  status: 'pending_auth' | 'active' | 'expired' | 'error';
  created_at: string;
  updated_at: string;
}

interface ConnectionFormData {
  name: string;
  consumerKey: string;
  consumerSecret: string;
  sandbox: boolean;
}

const Connections: React.FC = () => {
  const { addActivity } = useActivity();
  const [connections, setConnections] = useState<SalesforceConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingConnectionId, setEditingConnectionId] = useState<string | null>(null);
  const [formData, setFormData] = useState<ConnectionFormData>({
    name: '',
    consumerKey: '',
    consumerSecret: '',
    sandbox: false
  });
  const [formErrors, setFormErrors] = useState<Partial<ConnectionFormData>>({});
  const [submitting, setSubmitting] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedConnection, setSelectedConnection] = useState<string | null>(null);
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' });

  useEffect(() => {
    fetchConnections();
  }, []);

  const fetchConnections = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('http://localhost:4005/api/salesforce/connections', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setConnections(response.data.connections);
    } catch (error) {
      console.error('Error fetching connections:', error);
      showSnackbar('Failed to fetch connections', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showSnackbar = (message: string, severity: 'success' | 'error') => {
    setSnackbar({ open: true, message, severity });
  };

  const validateForm = (isEdit = false): boolean => {
    const errors: Partial<ConnectionFormData> = {};
    
    if (!formData.name.trim()) {
      errors.name = 'Connection name is required';
    }
    
    // For create, credentials are required. For edit, they're optional.
    if (!isEdit) {
      if (!formData.consumerKey.trim()) {
        errors.consumerKey = 'Consumer Key is required';
      }
      if (!formData.consumerSecret.trim()) {
        errors.consumerSecret = 'Consumer Secret is required';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateConnection = async () => {
    console.log('🔵 handleCreateConnection called', formData);
    if (!validateForm()) {
      console.log('❌ Form validation failed');
      return;
    }

    console.log('✅ Form validated, submitting...');
    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      console.log('📤 Sending POST request to /api/salesforce/connections');
      // Temporary: bypassing API gateway due to proxy timeout issues
      const response = await axios.post('http://localhost:4005/api/salesforce/connections', formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('✅ Response received:', response.data);

      if (response.data.success) {
        // Store the connection ID for the callback
        localStorage.setItem('pendingConnectionId', response.data.connection.id);
        
        // Add activity
        addActivity(`Created Salesforce connection: ${formData.name}`, 'connection');
        
        // Open Salesforce authorization URL
        window.open(response.data.connection.authUrl, '_blank');
        setCreateDialogOpen(false);
        setFormData({ name: '', consumerKey: '', consumerSecret: '', sandbox: false });
        setFormErrors({});
        showSnackbar('Connection created. Please complete authorization in the new window.', 'success');
        fetchConnections(); // Refresh the list
      }
    } catch (error: any) {
      console.error('Error creating connection:', error);
      showSnackbar(error.response?.data?.message || 'Failed to create connection', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>, connectionId: string) => {
    setAnchorEl(event.currentTarget);
    setSelectedConnection(connectionId);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedConnection(null);
  };

  const handleEditConnection = (connectionId: string) => {
    const connection = connections.find(c => c.id === connectionId);
    if (connection) {
      setEditingConnectionId(connectionId);
      setFormData({
        name: connection.name,
        consumerKey: '',
        consumerSecret: '',
        sandbox: false
      });
      setEditDialogOpen(true);
    }
    handleMenuClose();
  };

  const handleUpdateConnection = async () => {
    if (!validateForm(true)) { // Pass true for edit mode
      return;
    }

    if (!editingConnectionId) {
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `http://localhost:4005/api/salesforce/connections/${editingConnectionId}`,
        formData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        const connection = connections.find(c => c.id === editingConnectionId);
        addActivity(`Updated Salesforce connection: ${connection?.name || formData.name}`, 'connection');
        
        showSnackbar('Connection updated successfully. Please re-authorize if credentials changed.', 'success');
        setEditDialogOpen(false);
        setEditingConnectionId(null);
        setFormData({ name: '', consumerKey: '', consumerSecret: '', sandbox: false });
        setFormErrors({});
        fetchConnections();
        
        // If credentials were updated, open authorization URL
        if (response.data.authUrl) {
          localStorage.setItem('pendingConnectionId', editingConnectionId);
          window.open(response.data.authUrl, '_blank');
        }
      }
    } catch (error: any) {
      console.error('Error updating connection:', error);
      showSnackbar(error.response?.data?.message || 'Failed to update connection', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestConnection = async (connectionId: string) => {
    try {
      const token = localStorage.getItem('token');
      showSnackbar('Testing connection...', 'success');
      
      const response = await axios.post(`http://localhost:4005/api/salesforce/connections/${connectionId}/test`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        showSnackbar('Connection test successful!', 'success');
        addActivity('Salesforce connection test successful', 'connection');
      } else {
        showSnackbar(response.data.message || 'Connection test failed', 'error');
      }
    } catch (error: any) {
      console.error('Error testing connection:', error);
      showSnackbar(error.response?.data?.message || 'Connection test failed', 'error');
    }
    handleMenuClose();
  };

  const handleRefreshTokens = async (connectionId: string) => {
    try {
      const token = localStorage.getItem('token');
      showSnackbar('Refreshing tokens...', 'success');
      
      const response = await axios.post(`http://localhost:4005/api/salesforce/connections/${connectionId}/refresh`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        showSnackbar('Tokens refreshed successfully!', 'success');
        addActivity('Refreshed Salesforce connection tokens', 'connection');
        fetchConnections();
      }
    } catch (error: any) {
      console.error('Error refreshing tokens:', error);
      showSnackbar(error.response?.data?.message || 'Failed to refresh tokens', 'error');
    }
    handleMenuClose();
  };

  const handleDeleteConnection = async (connectionId: string) => {
    // Find the connection name before deleting
    const connection = connections.find(c => c.id === connectionId);
    const connectionName = connection?.name || 'Unknown connection';
    
    if (!window.confirm('Are you sure you want to delete this connection?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`http://localhost:4005/api/salesforce/connections/${connectionId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      // Add activity for deletion
      addActivity(`Deleted Salesforce connection: ${connectionName}`, 'connection');

      showSnackbar('Connection deleted successfully', 'success');
      fetchConnections();
    } catch (error: any) {
      console.error('Error deleting connection:', error);
      showSnackbar(error.response?.data?.message || 'Failed to delete connection', 'error');
    }
    handleMenuClose();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'success';
      case 'pending_auth': return 'warning';
      case 'expired': return 'error';
      case 'error': return 'error';
      default: return 'default';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return <CheckCircleIcon />;
      case 'pending_auth': return <ScheduleIcon />;
      case 'expired': return <ErrorIcon />;
      case 'error': return <ErrorIcon />;
      default: return null;
    }
  };

  if (loading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          Connections
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setCreateDialogOpen(true)}
        >
          New Connection
        </Button>
      </Box>

      <Typography variant="body1" color="text.secondary" mb={3}>
        Manage your Salesforce connections and integrations. Securely store credentials and manage OAuth2 flows.
      </Typography>

      {connections.length === 0 ? (
        <Card>
          <CardContent sx={{ textAlign: 'center', py: 6 }}>
            <Typography variant="h6" color="text.secondary" mb={2}>
              No connections configured
            </Typography>
            <Typography variant="body2" color="text.secondary" mb={3}>
              Create your first Salesforce connection to get started with integrations.
            </Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setCreateDialogOpen(true)}
            >
              Create Connection
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={3}>
          {connections.map((connection) => (
            <Grid item xs={12} md={6} lg={4} key={connection.id}>
              <Card>
                <CardContent>
                  <Box display="flex" justifyContent="space-between" alignItems="flex-start" mb={2}>
                    <Typography variant="h6" component="h3">
                      {connection.name}
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={(e) => handleMenuClick(e, connection.id)}
                    >
                      <MoreVertIcon />
                    </IconButton>
                  </Box>

                  <Box mb={2}>
                    {getStatusIcon(connection.status) ? (
                      <Chip
                        icon={getStatusIcon(connection.status)!}
                        label={connection.status.replace('_', ' ').toUpperCase()}
                        color={getStatusColor(connection.status) as any}
                        size="small"
                      />
                    ) : (
                      <Chip
                        label={connection.status.replace('_', ' ').toUpperCase()}
                        color={getStatusColor(connection.status) as any}
                        size="small"
                      />
                    )}
                  </Box>

                  {connection.instanceUrl && (
                    <Typography variant="body2" color="text.secondary" mb={1}>
                      <strong>Instance:</strong> {connection.instanceUrl}
                    </Typography>
                  )}

                  {connection.userInfo && (
                    <Box mb={2}>
                      <Typography variant="body2" color="text.secondary">
                        <strong>User:</strong> {connection.userInfo.name}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        <strong>Email:</strong> {connection.userInfo.email}
                      </Typography>
                    </Box>
                  )}

                  <Typography variant="caption" color="text.secondary">
                    Created: {new Date(connection.created_at).toLocaleDateString()}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Create Connection Dialog */}
      <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create Salesforce Connection</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            You'll need a Salesforce Connected App with OAuth2 enabled. The Consumer Key and Secret will be stored securely.
          </Alert>

          <TextField
            fullWidth
            label="Connection Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            error={!!formErrors.name}
            helperText={formErrors.name}
            margin="normal"
          />

          <TextField
            fullWidth
            label="Consumer Key"
            value={formData.consumerKey}
            onChange={(e) => setFormData({ ...formData, consumerKey: e.target.value })}
            error={!!formErrors.consumerKey}
            helperText={formErrors.consumerKey}
            margin="normal"
            type="password"
          />

          <TextField
            fullWidth
            label="Consumer Secret"
            value={formData.consumerSecret}
            onChange={(e) => setFormData({ ...formData, consumerSecret: e.target.value })}
            error={!!formErrors.consumerSecret}
            helperText={formErrors.consumerSecret}
            margin="normal"
            type="password"
          />

          <FormControlLabel
            control={
              <Switch
                checked={formData.sandbox}
                onChange={(e) => setFormData({ ...formData, sandbox: e.target.checked })}
              />
            }
            label="Sandbox Environment (test.salesforce.com)"
            sx={{ mt: 2 }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4, mt: 1 }}>
            Enable this only if using a Salesforce Sandbox account. Leave OFF for production (login.salesforce.com).
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
          <Button
            onClick={handleCreateConnection}
            variant="contained"
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={20} /> : <AddIcon />}
          >
            Create & Authorize
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Connection Dialog */}
      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Edit Salesforce Connection</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Updating credentials will require re-authorization with Salesforce.
          </Alert>

          <TextField
            fullWidth
            label="Connection Name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            error={!!formErrors.name}
            helperText={formErrors.name}
            margin="normal"
          />

          <TextField
            fullWidth
            label="Consumer Key"
            value={formData.consumerKey}
            onChange={(e) => setFormData({ ...formData, consumerKey: e.target.value })}
            error={!!formErrors.consumerKey}
            helperText={formErrors.consumerKey || 'Leave empty to keep existing'}
            margin="normal"
            type="password"
            placeholder="Enter new consumer key or leave empty"
          />

          <TextField
            fullWidth
            label="Consumer Secret"
            value={formData.consumerSecret}
            onChange={(e) => setFormData({ ...formData, consumerSecret: e.target.value })}
            error={!!formErrors.consumerSecret}
            helperText={formErrors.consumerSecret || 'Leave empty to keep existing'}
            margin="normal"
            type="password"
            placeholder="Enter new consumer secret or leave empty"
          />

          <FormControlLabel
            control={
              <Switch
                checked={formData.sandbox}
                onChange={(e) => setFormData({ ...formData, sandbox: e.target.checked })}
              />
            }
            label="Sandbox Environment (test.salesforce.com)"
            sx={{ mt: 2 }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4, mt: 1 }}>
            Enable this only if using a Salesforce Sandbox account. Leave OFF for production (login.salesforce.com).
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => {
            setEditDialogOpen(false);
            setEditingConnectionId(null);
            setFormData({ name: '', consumerKey: '', consumerSecret: '', sandbox: false });
            setFormErrors({});
          }}>
            Cancel
          </Button>
          <Button
            onClick={handleUpdateConnection}
            variant="contained"
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={20} /> : null}
          >
            Update Connection
          </Button>
        </DialogActions>
      </Dialog>

      {/* Connection Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={() => selectedConnection && handleEditConnection(selectedConnection)}>
          Edit Connection
        </MenuItem>
        <MenuItem onClick={() => selectedConnection && handleTestConnection(selectedConnection)}>
          Test Connection
        </MenuItem>
        <MenuItem onClick={() => selectedConnection && handleRefreshTokens(selectedConnection)}>
          <RefreshIcon sx={{ mr: 1 }} />
          Refresh Tokens
        </MenuItem>
        <MenuItem 
          onClick={() => selectedConnection && handleDeleteConnection(selectedConnection)}
          sx={{ color: 'error.main' }}
        >
          Delete Connection
        </MenuItem>
      </Menu>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar({ ...snackbar, open: false })}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Connections;
