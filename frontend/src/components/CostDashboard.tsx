import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Grid,
  CircularProgress,
  Alert,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  LinearProgress,
  Tooltip,
  IconButton,
  Collapse,
} from '@mui/material';
import {
  AttachMoney,
  TrendingUp,
  TrendingDown,
  Warning,
  Info,
  ExpandMore,
  ExpandLess,
  Lightbulb,
} from '@mui/icons-material';

interface CostData {
  totalMonthlyCost: number;
  totalDailyCost: number;
  services: ServiceCost[];
  lastUpdated: string;
}

interface ServiceCost {
  service: string;
  description: string;
  monthlyCost: number;
  breakdown: Record<string, number>;
  usage: Record<string, any>;
}

interface CostBreakdown {
  breakdown: (ServiceCost & { percentage: number })[];
  categories: {
    compute: number;
    storage: number;
    networking: number;
  };
}

interface Recommendation {
  service: string;
  type: string;
  description: string;
  potentialSavings: number;
  priority: 'high' | 'medium' | 'low';
}

export default function CostDashboard() {
  const [costData, setCostData] = useState<CostData | null>(null);
  const [breakdown, setBreakdown] = useState<CostBreakdown | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedService, setExpandedService] = useState<string | null>(null);

  useEffect(() => {
    fetchCostData();
    // Refresh every 5 minutes
    const interval = setInterval(fetchCostData, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const fetchCostData = async () => {
    try {
      setLoading(true);
      
      // Fetch current costs
      const costResponse = await fetch('/api/costs/current');
      if (!costResponse.ok) throw new Error('Failed to fetch cost data');
      const costResult = await costResponse.json();
      setCostData(costResult.data);

      // Fetch cost breakdown
      const breakdownResponse = await fetch('/api/costs/breakdown');
      if (!breakdownResponse.ok) throw new Error('Failed to fetch breakdown');
      const breakdownResult = await breakdownResponse.json();
      setBreakdown(breakdownResult.data);

      // Fetch recommendations
      const recResponse = await fetch('/api/costs/recommendations');
      if (!recResponse.ok) throw new Error('Failed to fetch recommendations');
      const recResult = await recResponse.json();
      setRecommendations(recResult.data.recommendations);

      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch cost data');
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'error';
      case 'medium': return 'warning';
      case 'low': return 'info';
      default: return 'default';
    }
  };

  if (loading && !costData) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" minHeight={200}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Alert severity="error" sx={{ mb: 2 }}>
        {error}
      </Alert>
    );
  }

  if (!costData || !breakdown) {
    return (
      <Alert severity="info" sx={{ mb: 2 }}>
        No cost data available. Make sure the cost calculator service is running.
      </Alert>
    );
  }

  return (
    <Box>
      {/* Total Monthly Cost Header */}
      <Card sx={{ mb: 4, background: 'linear-gradient(45deg, #1976d2 30%, #42a5f5 90%)' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 2 }}>
            <AttachMoney sx={{ fontSize: 40, color: 'white', mr: 2 }} />
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="h3" sx={{ color: 'white', fontWeight: 'bold' }}>
                {formatCurrency(costData.totalMonthlyCost)}
              </Typography>
              <Typography variant="h6" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                Total Monthly AWS Cost
              </Typography>
              <Typography variant="body1" sx={{ color: 'rgba(255,255,255,0.7)' }}>
                {formatCurrency(costData.totalDailyCost)} per day
              </Typography>
            </Box>
          </Box>
        </CardContent>
      </Card>

      {/* Cost Overview Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <TrendingUp color="success" sx={{ mr: 1 }} />
                <Typography variant="h6">Compute</Typography>
              </Box>
              <Typography variant="h4" color="success.main">
                {formatCurrency(breakdown.categories.compute)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {Math.round((breakdown.categories.compute / costData.totalMonthlyCost) * 100)}% of total
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Info color="info" sx={{ mr: 1 }} />
                <Typography variant="h6">Storage</Typography>
              </Box>
              <Typography variant="h4" color="info.main">
                {formatCurrency(breakdown.categories.storage)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {Math.round((breakdown.categories.storage / costData.totalMonthlyCost) * 100)}% of total
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <Warning color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">Networking</Typography>
              </Box>
              <Typography variant="h4" color="warning.main">
                {formatCurrency(breakdown.categories.networking)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {Math.round((breakdown.categories.networking / costData.totalMonthlyCost) * 100)}% of total
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                <AttachMoney color="primary" sx={{ mr: 1 }} />
                <Typography variant="h6">Daily Average</Typography>
              </Box>
              <Typography variant="h4" color="primary">
                {formatCurrency(costData.totalDailyCost)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Per day cost
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        {/* Service Breakdown */}
        <Grid item xs={12} lg={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Cost Breakdown by Service
              </Typography>
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Service</TableCell>
                      <TableCell>Monthly Cost</TableCell>
                      <TableCell>Percentage</TableCell>
                      <TableCell>Details</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {breakdown.breakdown.map((service) => (
                      <React.Fragment key={service.service}>
                        <TableRow>
                          <TableCell>
                            <Box>
                              <Typography variant="subtitle2">
                                {service.service}
                              </Typography>
                              <Typography variant="body2" color="text.secondary">
                                {service.description}
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography variant="h6">
                              {formatCurrency(service.monthlyCost)}
                            </Typography>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', minWidth: 120 }}>
                              <LinearProgress
                                variant="determinate"
                                value={service.percentage}
                                sx={{ flexGrow: 1, mr: 1 }}
                              />
                              <Typography variant="body2">
                                {service.percentage}%
                              </Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <IconButton
                              size="small"
                              onClick={() => setExpandedService(
                                expandedService === service.service ? null : service.service
                              )}
                            >
                              {expandedService === service.service ? <ExpandLess /> : <ExpandMore />}
                            </IconButton>
                          </TableCell>
                        </TableRow>
                        <TableRow>
                          <TableCell colSpan={4} sx={{ py: 0 }}>
                            <Collapse in={expandedService === service.service}>
                              <Box sx={{ p: 2, bgcolor: 'grey.50' }}>
                                <Typography variant="subtitle2" gutterBottom>
                                  Cost Breakdown:
                                </Typography>
                                {Object.entries(service.breakdown).map(([key, value]) => (
                                  <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                    <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                                      {key.replace(/([A-Z])/g, ' $1').trim()}:
                                    </Typography>
                                    <Typography variant="body2">
                                      {formatCurrency(value)}
                                    </Typography>
                                  </Box>
                                ))}
                                <Typography variant="subtitle2" gutterBottom sx={{ mt: 2 }}>
                                  Usage Details:
                                </Typography>
                                {Object.entries(service.usage).map(([key, value]) => (
                                  <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                                    <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>
                                      {key.replace(/([A-Z])/g, ' $1').trim()}:
                                    </Typography>
                                    <Typography variant="body2">
                                      {typeof value === 'number' ? value.toLocaleString() : value}
                                    </Typography>
                                  </Box>
                                ))}
                              </Box>
                            </Collapse>
                          </TableCell>
                        </TableRow>
                      </React.Fragment>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        </Grid>

        {/* Cost Optimization Recommendations */}
        <Grid item xs={12} lg={4}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
                <Lightbulb color="warning" sx={{ mr: 1 }} />
                <Typography variant="h6">
                  Cost Optimization
                </Typography>
              </Box>
              
              {recommendations.length === 0 ? (
                <Alert severity="success">
                  No optimization recommendations at this time. Your costs are well optimized!
                </Alert>
              ) : (
                <Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Potential monthly savings: {formatCurrency(
                      recommendations.reduce((sum, rec) => sum + rec.potentialSavings, 0)
                    )}
                  </Typography>
                  
                  {recommendations.map((rec, index) => (
                    <Paper key={index} sx={{ p: 2, mb: 2 }} elevation={1}>
                      <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                        <Chip
                          label={rec.priority}
                          color={getPriorityColor(rec.priority) as any}
                          size="small"
                          sx={{ mr: 1 }}
                        />
                        <Typography variant="subtitle2">
                          {rec.service}
                        </Typography>
                      </Box>
                      <Typography variant="body2" sx={{ mb: 1 }}>
                        {rec.description}
                      </Typography>
                      <Typography variant="body2" color="success.main">
                        Potential savings: {formatCurrency(rec.potentialSavings)}/month
                      </Typography>
                    </Paper>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Box sx={{ mt: 2, textAlign: 'center' }}>
        <Typography variant="caption" color="text.secondary">
          Last updated: {new Date(costData.lastUpdated).toLocaleString()}
        </Typography>
      </Box>
    </Box>
  );
}
