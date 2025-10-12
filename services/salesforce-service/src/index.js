const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const SecretsManager = require('./secretsManager');
const SalesforceClient = require('./salesforceClient');
const ConnectionsDatabase = require('./database');
const { connectionConfigSchema, authCallbackSchema, connectionUpdateSchema } = require('./validation');

require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 4005;

// Initialize services
const secretsManager = new SecretsManager();
const connectionsDb = new ConnectionsDatabase();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Request logging
app.use((req, res, next) => {
  console.log(`📨 ${req.method} ${req.path}`);
  next();
});

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Auth middleware - verify JWT token
const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  
  const token = authHeader.substring(7);
  
  try {
    // Verify JWT token
    console.log('🔍 Verifying JWT token (length:', token.length, ')');
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production');
    console.log('✅ JWT verified, user ID:', decoded.userId);
    req.user = { id: decoded.userId };
    next();
  } catch (error) {
    console.error('❌ JWT verification error:', error.message);
    return res.status(401).json({ success: false, error: 'Invalid or expired token', message: error.message });
  }
};

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', service: 'salesforce-service' });
});

// Get all connections for user
app.get('/api/salesforce/connections', authenticate, async (req, res) => {
  try {
    const connections = await connectionsDb.getConnectionsByUserId(req.user.id);
    res.json({ success: true, connections });
  } catch (error) {
    console.error('Error fetching connections:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch connections' });
  }
});

// Create new connection configuration
app.post('/api/salesforce/connections', authenticate, async (req, res) => {
  try {
    console.log('📥 Received connection create request from user:', req.user.id);
    const { error, value } = connectionConfigSchema.validate(req.body);
    if (error) {
      console.log('❌ Validation error:', error.details[0].message);
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const connectionId = uuidv4();
    const { name, consumerKey, consumerSecret, sandbox } = value;
    console.log('🔑 Processing connection for:', name);

    // Store credentials securely in LocalStack/AWS Secrets Manager
    try {
      await secretsManager.storeCredentials(connectionId, consumerKey, consumerSecret);
      console.log('✅ Credentials stored in Secrets Manager');
    } catch (secretError) {
      console.error('❌ Failed to store credentials:', secretError);
      return res.status(500).json({ 
        success: false, 
        message: 'Failed to store credentials securely',
        error: secretError.message 
      });
    }

    // Create Salesforce client
    const authEndpoint = sandbox 
      ? 'https://test.salesforce.com/services/oauth2/authorize'
      : 'https://login.salesforce.com/services/oauth2/authorize';
    
    const tokenEndpoint = sandbox
      ? 'https://test.salesforce.com/services/oauth2/token'
      : 'https://login.salesforce.com/services/oauth2/token';

    const sfClient = new SalesforceClient({
      consumerKey,
      authorizationEndpoint: authEndpoint,
      tokenEndpoint: tokenEndpoint
    });

    // Generate authorization URL with PKCE
    const { authUrl, state, codeVerifier } = sfClient.generateAuthUrl();

    // Store the code verifier in Secrets Manager alongside the credentials
    await secretsManager.storeCodeVerifier(connectionId, codeVerifier);
    console.log('✅ Code verifier stored in Secrets Manager');

    // Store connection in database (only metadata, credentials are in Secrets Manager)
    const connectionData = {
      id: connectionId,
      name,
      consumerKeyRef: connectionId, // Reference to secret in Secrets Manager
      consumerKey: null, // Not stored in DB - in Secrets Manager
      consumerSecret: null, // Not stored in DB - in Secrets Manager
      instanceUrl: null,
      accessToken: null,
      refreshToken: null,
      tokenExpiresAt: null,
      userInfo: null,
      status: 'pending_auth'
    };

    console.log('💾 Saving connection metadata to database...');
    const connection = await connectionsDb.createConnection(req.user.id, connectionData);
    console.log('✅ Connection metadata saved successfully');

    res.json({
      success: true,
      connection: {
        id: connection.id,
        name: connection.name,
        status: connection.status,
        authUrl,
        state
      }
    });
  } catch (error) {
    console.error('Error creating connection:', error);
    res.status(500).json({ success: false, message: 'Failed to create connection' });
  }
});

// Handle OAuth callback
app.post('/api/salesforce/connections/:connectionId/callback', authenticate, async (req, res) => {
  try {
    const { connectionId } = req.params;
    const { error, value } = authCallbackSchema.validate({ ...req.body, connectionId });
    if (error) {
      return res.status(400).json({ success: false, message: error.details[0].message });
    }

    const { code, state } = value;

    // Get connection
    const connection = await connectionsDb.getConnectionById(connectionId, req.user.id);
    if (!connection) {
      return res.status(404).json({ success: false, message: 'Connection not found' });
    }

    // Get credentials
    const credentials = await secretsManager.getCredentials(connectionId);
    if (!credentials) {
      return res.status(500).json({ success: false, message: 'Credentials not found' });
    }

    // Get code verifier
    const codeVerifier = await secretsManager.getCodeVerifier(connectionId);
    if (!codeVerifier) {
      return res.status(500).json({ success: false, message: 'Code verifier not found. Please try creating the connection again.' });
    }

    // Create Salesforce client with credentials
    const sfClient = new SalesforceClient({
      consumerKey: credentials.consumerKey,
      consumerSecret: credentials.consumerSecret
    });

    // Exchange code for tokens using PKCE
    const tokens = await sfClient.exchangeCodeForTokens(code, state, codeVerifier);
    
    // Clean up the code verifier (it's one-time use)
    await secretsManager.deleteCodeVerifier(connectionId);

    // Get user info
    const userInfoResult = await sfClient.getUserInfo(tokens.access_token, tokens.instance_url);

    // Update connection with tokens and user info
    const updates = {
      instance_url: tokens.instance_url,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      token_expires_at: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
      user_info: userInfoResult.success ? userInfoResult.user : null,
      status: 'active'
    };

    const updatedConnection = await connectionsDb.updateConnection(connectionId, req.user.id, updates);

    res.json({
      success: true,
      connection: {
        id: updatedConnection.id,
        name: updatedConnection.name,
        status: updatedConnection.status,
        instanceUrl: updatedConnection.instance_url,
        userInfo: updatedConnection.user_info
      }
    });
  } catch (error) {
    console.error('Error handling OAuth callback:', error);
    res.status(500).json({ success: false, message: 'OAuth callback failed', error: error.message });
  }
});

// Test connection
app.post('/api/salesforce/connections/:connectionId/test', authenticate, async (req, res) => {
  try {
    const { connectionId } = req.params;
    
    const connection = await connectionsDb.getConnectionById(connectionId, req.user.id);
    if (!connection) {
      return res.status(404).json({ success: false, message: 'Connection not found' });
    }

    if (!connection.access_token) {
      return res.status(400).json({ success: false, message: 'Connection not authenticated' });
    }

    const sfClient = new SalesforceClient();
    const testResult = await sfClient.testConnection(connection.access_token, connection.instance_url);

    res.json({
      success: testResult.success,
      message: testResult.message,
      data: testResult.success ? testResult.data : testResult.error
    });
  } catch (error) {
    console.error('Error testing connection:', error);
    res.status(500).json({ success: false, message: 'Connection test failed' });
  }
});

// Update connection
app.put('/api/salesforce/connections/:connectionId', authenticate, async (req, res) => {
  try {
    const { connectionId } = req.params;
    const { name, consumerKey, consumerSecret, sandbox } = req.body;
    
    // Get existing connection
    const connection = await connectionsDb.getConnectionById(connectionId, req.user.id);
    if (!connection) {
      return res.status(404).json({ success: false, message: 'Connection not found' });
    }

    // Update name if provided
    if (name) {
      await connectionsDb.updateConnectionName(connectionId, req.user.id, name);
    }

    let authUrl = null;

    // If credentials are provided, update them and require re-authorization
    if (consumerKey && consumerSecret) {
      console.log('📝 Updating credentials for connection:', connectionId);
      
      // Update credentials in Secrets Manager
      await secretsManager.storeCredentials(connectionId, consumerKey, consumerSecret);
      
      // Create Salesforce client
      const authEndpoint = sandbox 
        ? 'https://test.salesforce.com/services/oauth2/authorize'
        : 'https://login.salesforce.com/services/oauth2/authorize';
      
      const tokenEndpoint = sandbox
        ? 'https://test.salesforce.com/services/oauth2/token'
        : 'https://login.salesforce.com/services/oauth2/token';

      const sfClient = new SalesforceClient({
        consumerKey,
        authorizationEndpoint: authEndpoint,
        tokenEndpoint: tokenEndpoint
      });

      // Generate new authorization URL with PKCE
      const { authUrl: newAuthUrl, state, codeVerifier } = sfClient.generateAuthUrl();
      authUrl = newAuthUrl;

      // Store the code verifier
      await secretsManager.storeCodeVerifier(connectionId, codeVerifier);
      
      // Update connection status to pending_auth
      await connectionsDb.updateConnectionStatus(connectionId, req.user.id, 'pending_auth');
    }

    // Get updated connection
    const updatedConnection = await connectionsDb.getConnectionById(connectionId, req.user.id);

    res.json({
      success: true,
      authUrl, // Will be null if credentials weren't updated
      connection: {
        id: updatedConnection.id,
        name: updatedConnection.name,
        status: updatedConnection.status,
        instanceUrl: updatedConnection.instance_url,
        userInfo: updatedConnection.user_info
      }
    });
  } catch (error) {
    console.error('Error updating connection:', error);
    res.status(500).json({ success: false, message: 'Failed to update connection' });
  }
});

// Delete connection
app.delete('/api/salesforce/connections/:connectionId', authenticate, async (req, res) => {
  try {
    const { connectionId } = req.params;
    
    const deleted = await connectionsDb.deleteConnection(connectionId, req.user.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Connection not found' });
    }

    // Delete credentials and code verifier from secrets manager
    await secretsManager.deleteCredentials(connectionId);
    await secretsManager.deleteCodeVerifier(connectionId); // Clean up if exists

    res.json({ success: true, message: 'Connection deleted successfully' });
  } catch (error) {
    console.error('Error deleting connection:', error);
    res.status(500).json({ success: false, message: 'Failed to delete connection' });
  }
});

// Refresh tokens for a connection
app.post('/api/salesforce/connections/:connectionId/refresh', authenticate, async (req, res) => {
  try {
    const { connectionId } = req.params;
    
    const connection = await connectionsDb.getConnectionById(connectionId, req.user.id);
    if (!connection) {
      return res.status(404).json({ success: false, message: 'Connection not found' });
    }

    if (!connection.refresh_token) {
      return res.status(400).json({ success: false, message: 'No refresh token available' });
    }

    // Get credentials
    const credentials = await secretsManager.getCredentials(connectionId);
    if (!credentials) {
      return res.status(500).json({ success: false, message: 'Credentials not found' });
    }

    // Create Salesforce client
    const sfClient = new SalesforceClient({
      consumerKey: credentials.consumerKey,
      consumerSecret: credentials.consumerSecret
    });

    // Refresh tokens
    const newTokens = await sfClient.refreshAccessToken(connection.refresh_token);

    // Update connection with new tokens
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2 hours from now
    const updatedConnection = await connectionsDb.refreshTokens(
      connectionId, 
      newTokens.access_token, 
      newTokens.refresh_token || connection.refresh_token,
      expiresAt
    );

    res.json({
      success: true,
      message: 'Tokens refreshed successfully',
      connection: {
        id: updatedConnection.id,
        name: updatedConnection.name,
        status: updatedConnection.status
      }
    });
  } catch (error) {
    console.error('Error refreshing tokens:', error);
    res.status(500).json({ success: false, message: 'Token refresh failed', error: error.message });
  }
});

// Global error handler (must be last)
app.use((err, req, res, next) => {
  console.error('❌ Unhandled error:', err.message, err.stack);
  if (!res.headersSent) {
    res.status(500).json({ 
      success: false, 
      error: 'Internal server error', 
      message: err.message 
    });
  }
});

app.listen(PORT, () => {
  console.log(`🔗 Salesforce service running on port ${PORT}`);
  console.log(`🔐 Secrets Manager: ${process.env.NODE_ENV === 'development' ? 'LocalStack' : 'AWS'}`);
});

module.exports = app;
