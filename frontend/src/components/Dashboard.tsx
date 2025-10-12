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
import CostDashboard from './CostDashboard';

export default function Dashboard() {
  const { user } = useAuth();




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


      {/* System Status Overview */}
      <Card sx={{ mb: 4 }}>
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
            <Button variant="outlined" href="/services">
              View Detailed Status
            </Button>
          </Box>
        </CardContent>
      </Card>

      {/* AWS Cost Dashboard */}
      <Box sx={{ mt: 4 }}>
        <Typography variant="h5" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
          <TrendingUp sx={{ mr: 1 }} />
          AWS Cost Analysis
        </Typography>
        <CostDashboard />
      </Box>
    </Container>
  );
}
