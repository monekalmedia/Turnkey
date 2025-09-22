import React from 'react';
import {
  Container,
  Grid,
  Card,
  CardContent,
  Typography,
  Box,
  Paper,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Chip,
  Button,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  TrendingUp,
  People,
  Notifications,
  Security,
  Speed,
  CloudDone,
  Settings,
  Analytics,
} from '@mui/icons-material';
import { useAuth } from '../contexts/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();

  const stats = [
    { title: 'Active Services', value: '4', icon: <CloudDone />, color: 'success' },
    { title: 'API Requests', value: '1,234', icon: <TrendingUp />, color: 'primary' },
    { title: 'Users Online', value: '1', icon: <People />, color: 'info' },
    { title: 'System Health', value: '98%', icon: <Speed />, color: 'success' },
  ];

  const recentActivity = [
    { action: 'User registered', time: 'Just now', icon: <People /> },
    { action: 'Auth service started', time: '5 minutes ago', icon: <Security /> },
    { action: 'Database connected', time: '10 minutes ago', icon: <CloudDone /> },
    { action: 'System initialized', time: '15 minutes ago', icon: <Settings /> },
  ];

  const quickActions = [
    { title: 'View Utilities', description: 'Access development tools and service status' },
    { title: 'User Management', description: 'Manage user accounts and permissions' },
    { title: 'Analytics', description: 'View system metrics and performance data' },
    { title: 'Settings', description: 'Configure system preferences' },
  ];

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Welcome back, {user?.email?.split('@')[0]}! 👋
        </Typography>
        <Typography variant="subtitle1" color="text.secondary">
          Here's what's happening with your Turnkey Platform today.
        </Typography>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {stats.map((stat, index) => (
          <Grid item xs={12} sm={6} md={3} key={index}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                  <Box sx={{ 
                    p: 1, 
                    borderRadius: 1, 
                    bgcolor: `${stat.color}.light`, 
                    color: `${stat.color}.main`,
                    mr: 2 
                  }}>
                    {stat.icon}
                  </Box>
                  <Box>
                    <Typography variant="h4" component="div">
                      {stat.value}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {stat.title}
                    </Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        {/* Recent Activity */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <Analytics sx={{ mr: 1 }} />
                Recent Activity
              </Typography>
              <List>
                {recentActivity.map((activity, index) => (
                  <ListItem key={index}>
                    <ListItemIcon>
                      {activity.icon}
                    </ListItemIcon>
                    <ListItemText
                      primary={activity.action}
                      secondary={activity.time}
                    />
                  </ListItem>
                ))}
              </List>
            </CardContent>
          </Card>
        </Grid>

        {/* Quick Actions */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <DashboardIcon sx={{ mr: 1 }} />
                Quick Actions
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {quickActions.map((action, index) => (
                  <Paper 
                    key={index} 
                    sx={{ 
                      p: 2, 
                      cursor: 'pointer',
                      '&:hover': { bgcolor: 'action.hover' }
                    }}
                    elevation={1}
                  >
                    <Typography variant="subtitle2" gutterBottom>
                      {action.title}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {action.description}
                    </Typography>
                  </Paper>
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* System Status Overview */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
                <CloudDone sx={{ mr: 1 }} />
                System Status
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Chip label="Auth Service" color="success" variant="outlined" />
                <Chip label="User Service" color="success" variant="outlined" />
                <Chip label="Notification Service" color="success" variant="outlined" />
                <Chip label="API Gateway" color="success" variant="outlined" />
                <Chip label="PostgreSQL" color="success" variant="outlined" />
                <Chip label="Redis" color="success" variant="outlined" />
              </Box>
              <Box sx={{ mt: 2 }}>
                <Button variant="outlined" href="/utilities">
                  View Detailed Status
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Container>
  );
}
