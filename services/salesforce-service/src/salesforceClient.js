const axios = require('axios');
const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');

class SalesforceClient {
  constructor(config = {}) {
    this.authorizationEndpoint = config.authorizationEndpoint || 'https://login.salesforce.com/services/oauth2/authorize';
    this.tokenEndpoint = config.tokenEndpoint || 'https://login.salesforce.com/services/oauth2/token';
    this.consumerKey = config.consumerKey;
    this.consumerSecret = config.consumerSecret;
    this.redirectUri = config.redirectUri || `${process.env.FRONTEND_URL || 'http://localhost:3000'}/connections/salesforce/callback`;
    this.codeVerifierStore = new Map(); // Store code verifiers by state
  }

  // Generate PKCE code verifier and challenge
  generatePKCE() {
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    
    return { codeVerifier, codeChallenge };
  }

  generateAuthUrl(state = null) {
    if (!this.consumerKey) {
      throw new Error('Consumer Key is required for authorization');
    }

    const stateParam = state || uuidv4();
    const { codeVerifier, codeChallenge } = this.generatePKCE();
    
    // Store the code verifier for later use during token exchange
    this.codeVerifierStore.set(stateParam, codeVerifier);
    
    console.log('🔗 Generating OAuth URL with PKCE');
    console.log('🔗 redirect_uri:', this.redirectUri);
    console.log('🔗 code_challenge:', codeChallenge);
    
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: this.consumerKey,
      redirect_uri: this.redirectUri,
      state: stateParam,
      scope: 'api refresh_token',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256'
    });

    const authUrl = `${this.authorizationEndpoint}?${params.toString()}`;
    console.log('🔗 Full auth URL:', authUrl);
    
    return {
      authUrl,
      state: stateParam,
      codeVerifier // Return this so we can store it
    };
  }

  async exchangeCodeForTokens(authorizationCode, state, codeVerifier) {
    if (!this.consumerKey || !this.consumerSecret) {
      throw new Error('Consumer Key and Consumer Secret are required for token exchange');
    }

    // Use provided codeVerifier or try to get from store
    const verifier = codeVerifier || this.codeVerifierStore.get(state);
    if (!verifier) {
      throw new Error('Code verifier not found for this authorization request');
    }

    try {
      console.log('🔄 Exchanging code for tokens with PKCE');
      const response = await axios.post(this.tokenEndpoint, new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: this.consumerKey,
        client_secret: this.consumerSecret,
        redirect_uri: this.redirectUri,
        code: authorizationCode,
        code_verifier: verifier
      }), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json'
        }
      });

      return {
        access_token: response.data.access_token,
        refresh_token: response.data.refresh_token,
        instance_url: response.data.instance_url,
        id: response.data.id,
        token_type: response.data.token_type,
        issued_at: response.data.issued_at,
        signature: response.data.signature,
        scope: response.data.scope
      };
    } catch (error) {
      console.error('Salesforce token exchange error:', error.response?.data || error.message);
      throw new Error(`Token exchange failed: ${error.response?.data?.error_description || error.message}`);
    }
  }

  async refreshAccessToken(refreshToken) {
    if (!this.consumerKey || !this.consumerSecret) {
      throw new Error('Consumer Key and Consumer Secret are required for token refresh');
    }

    try {
      const response = await axios.post(this.tokenEndpoint, new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: this.consumerKey,
        client_secret: this.consumerSecret,
        refresh_token: refreshToken
      }), {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Accept': 'application/json'
        }
      });

      return {
        access_token: response.data.access_token,
        instance_url: response.data.instance_url,
        id: response.data.id,
        token_type: response.data.token_type,
        issued_at: response.data.issued_at,
        signature: response.data.signature,
        scope: response.data.scope
      };
    } catch (error) {
      console.error('Salesforce token refresh error:', error.response?.data || error.message);
      throw new Error(`Token refresh failed: ${error.response?.data?.error_description || error.message}`);
    }
  }

  async testConnection(accessToken, instanceUrl) {
    try {
      const response = await axios.get(`${instanceUrl}/services/data/v58.0/`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Accept': 'application/json'
        }
      });

      return {
        success: true,
        data: response.data,
        message: 'Connection successful'
      };
    } catch (error) {
      console.error('Salesforce connection test error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data || error.message,
        message: 'Connection test failed'
      };
    }
  }

  async getUserInfo(accessToken, instanceUrl) {
    try {
      const response = await axios.get(`${instanceUrl}/services/oauth2/userinfo`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Accept': 'application/json'
        }
      });

      return {
        success: true,
        user: response.data
      };
    } catch (error) {
      console.error('Salesforce user info error:', error.response?.data || error.message);
      return {
        success: false,
        error: error.response?.data || error.message
      };
    }
  }
}

module.exports = SalesforceClient;
