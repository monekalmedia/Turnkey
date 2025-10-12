const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { createProxyMiddleware } = require('http-proxy-middleware');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'healthy', service: 'api-gateway' });
});

// Service URLs
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:4001';
const USER_SERVICE_URL = process.env.USER_SERVICE_URL || 'http://user-service:4002';
const NOTIFICATION_SERVICE_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:4003';
const COST_CALCULATOR_URL = process.env.COST_CALCULATOR_URL || 'http://cost-calculator:4004';

// Route to auth service
app.use('/api/auth', createProxyMiddleware({
  target: AUTH_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/auth': '/api/auth'
  }
}));

// Route to user service
app.use('/api/users', createProxyMiddleware({
  target: USER_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/users': '/api/users'
  }
}));

// Route to notification service
app.use('/api/notifications', createProxyMiddleware({
  target: NOTIFICATION_SERVICE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/notifications': '/api/notifications'
  }
}));

// Route to cost calculator service
app.use('/api/costs', createProxyMiddleware({
  target: COST_CALCULATOR_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/costs': '/api/costs'
  }
}));

app.use('/api/metrics', createProxyMiddleware({
  target: COST_CALCULATOR_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/metrics': '/api/metrics'
  }
}));

// Default route
app.get('/', (req, res) => {
  res.json({
    message: 'Turnkey Platform API Gateway',
    version: '1.0.0',
    services: {
      auth: `${AUTH_SERVICE_URL}/health`,
      users: `${USER_SERVICE_URL}/health`,
      notifications: `${NOTIFICATION_SERVICE_URL}/health`,
      costCalculator: `${COST_CALCULATOR_URL}/health`
    }
  });
});

app.listen(PORT, () => {
  console.log(`🚪 API Gateway running on port ${PORT}`);
  console.log(`🔗 Routing to:`);
  console.log(`   Auth: ${AUTH_SERVICE_URL}`);
  console.log(`   Users: ${USER_SERVICE_URL}`);
  console.log(`   Notifications: ${NOTIFICATION_SERVICE_URL}`);
  console.log(`   Cost Calculator: ${COST_CALCULATOR_URL}`);
});
