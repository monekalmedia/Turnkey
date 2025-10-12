const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const CostCalculator = require('./costCalculator');
const MetricsCollector = require('./metricsCollector');

const app = express();
const port = process.env.PORT || 4004;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Initialize services
const costCalculator = new CostCalculator();
const metricsCollector = new MetricsCollector();

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'cost-calculator' });
});

// Get current cost estimates
app.get('/api/costs/current', async (req, res) => {
  try {
    const costs = await costCalculator.getCurrentCosts();
    res.json({
      success: true,
      data: costs,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting current costs:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate current costs'
    });
  }
});

// Get cost breakdown by service
app.get('/api/costs/breakdown', async (req, res) => {
  try {
    const breakdown = await costCalculator.getCostBreakdown();
    res.json({
      success: true,
      data: breakdown,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting cost breakdown:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get cost breakdown'
    });
  }
});

// Get cost projections
app.get('/api/costs/projections', async (req, res) => {
  try {
    const { period = '30d' } = req.query;
    const projections = await costCalculator.getProjections(period);
    res.json({
      success: true,
      data: projections,
      period,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting cost projections:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to calculate cost projections'
    });
  }
});

// Get usage metrics
app.get('/api/metrics/usage', async (req, res) => {
  try {
    const metrics = await metricsCollector.getUsageMetrics();
    res.json({
      success: true,
      data: metrics,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting usage metrics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get usage metrics'
    });
  }
});

// Get cost optimization recommendations
app.get('/api/costs/recommendations', async (req, res) => {
  try {
    const recommendations = await costCalculator.getOptimizationRecommendations();
    res.json({
      success: true,
      data: recommendations,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error getting recommendations:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to get optimization recommendations'
    });
  }
});

// Start metrics collection
metricsCollector.startCollection();

app.listen(port, () => {
  console.log(`💰 Cost Calculator service running on port ${port}`);
  console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔍 Metrics collection: ${process.env.ENABLE_METRICS !== 'false' ? 'enabled' : 'disabled'}`);
});

module.exports = app;
