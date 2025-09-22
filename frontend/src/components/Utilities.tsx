import React, { useState, useEffect, useCallback } from 'react';
import {
  Container,
  Grid,
  Card,
  CardContent,
  Button,
  Box,
  Alert,
  CircularProgress,
  Chip,
  Typography,
} from '@mui/material';
import {
  Security,
  Person,
  Api,
  CheckCircle,
  Error,
  Storage,
  Memory,
} from '@mui/icons-material';

interface ServiceStatus {
  name: string;
  url: string;
  status: 'healthy' | 'error' | 'loading';
  icon: React.ReactElement;
}

export default function Utilities() {
  const [services, setServices] = useState<ServiceStatus[]>([
    { name: 'API Gateway', url: 'http://localhost:4000/health', status: 'loading', icon: <Api /> },
    { name: 'Auth Service', url: 'http://localhost:4001/health', status: 'loading', icon: <Security /> },
    { name: 'User Service', url: 'http://localhost:4002/health', status: 'loading', icon: <Person /> },
    { name: 'Notification Service', url: 'http://localhost:4003/health', status: 'loading', icon: <Api /> }
  ]);

  const checkServiceHealth = async (service: ServiceStatus) => {
    try {
      const response = await fetch(service.url);
      return response.ok ? 'healthy' : 'error';
    } catch (error) {
      return 'error';
    }
  };

  const checkAllServices = useCallback(async () => {
    const updatedServices = await Promise.all(
      services.map(async (service) => ({
        ...service,
        status: await checkServiceHealth(service) as 'healthy' | 'error' | 'loading'
      }))
    );
    setServices(updatedServices);
  }, [services]);

  useEffect(() => {
    checkAllServices();
    const interval = setInterval(checkAllServices, 10000); // Check every 10 seconds
    return () => clearInterval(interval);
  }, [checkAllServices]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy': return <CheckCircle />;
      case 'error': return <Error />;
      default: return <CircularProgress size={20} />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'healthy': return 'success';
      case 'error': return 'error';
      default: return 'default';
    }
  };

  const openUrl = (url: string) => {
    window.open(url, '_blank');
  };

  return (
    <Container maxWidth="lg">
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" gutterBottom>
          Development Utilities
        </Typography>
        <Typography variant="subtitle1" color="text.secondary">
          Monitor services, access databases, and manage your local development environment.
        </Typography>
      </Box>

      <Box sx={{ mb: 4 }}>
        <Typography variant="h5" gutterBottom>
          Service Status
        </Typography>
        <Alert severity="info" sx={{ mb: 2 }}>
          All services are running in development mode. Health checks refresh every 10 seconds.
        </Alert>

        <Grid container spacing={3}>
          {services.map((service, index) => (
            <Grid item xs={12} sm={6} md={3} key={index}>
              <Card>
                <CardContent>
                  <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                    {service.icon}
                    <Typography variant="h6" sx={{ ml: 1 }}>
                      {service.name}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Chip
                      icon={getStatusIcon(service.status)}
                      label={service.status}
                      color={getStatusColor(service.status) as any}
                      variant="outlined"
                    />
                    <Button
                      size="small"
                      onClick={() => openUrl(service.url)}
                      disabled={service.status !== 'healthy'}
                    >
                      Test
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>

        <Box sx={{ mt: 2, textAlign: 'center' }}>
          <Button variant="outlined" onClick={checkAllServices}>
            Refresh All Services
          </Button>
        </Box>
      </Box>

      <Box sx={{ mb: 4 }}>
        <Typography variant="h5" gutterBottom>
          Database Access
        </Typography>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Storage color="primary" />
                  <Typography variant="h6" sx={{ ml: 1 }}>
                    PostgreSQL
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Access the PostgreSQL database with pgAdmin web interface
                </Typography>
                <Button
                  variant="contained"
                  onClick={() => openUrl('http://localhost:5050')}
                  fullWidth
                >
                  Open pgAdmin
                </Button>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} md={6}>
            <Card>
              <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                  <Memory color="error" />
                  <Typography variant="h6" sx={{ ml: 1 }}>
                    Redis
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Monitor Redis cache with RedisInsight web interface
                </Typography>
                <Button
                  variant="contained"
                  color="error"
                  onClick={() => openUrl('http://localhost:8001')}
                  fullWidth
                >
                  Open RedisInsight
                </Button>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Box>

      <Box sx={{ mb: 4 }}>
        <Typography variant="h5" gutterBottom>
          Quick Actions
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <Button
              variant="outlined"
              fullWidth
              onClick={() => openUrl('http://localhost:4000')}
            >
              Test API Gateway
            </Button>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Button
              variant="outlined"
              fullWidth
              onClick={() => openUrl('http://localhost:4001/health')}
            >
              Auth Service Health
            </Button>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Button
              variant="outlined"
              fullWidth
              onClick={() => openUrl('http://localhost:4002/health')}
            >
              User Service Health
            </Button>
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Button
              variant="outlined"
              fullWidth
              onClick={() => openUrl('http://localhost:4003/health')}
            >
              Notification Service Health
            </Button>
          </Grid>
        </Grid>
      </Box>
    </Container>
  );
}
