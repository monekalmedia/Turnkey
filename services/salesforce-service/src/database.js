const { Pool } = require('pg');

class ConnectionsDatabase {
  constructor() {
    this.pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
    });
  }

  async createConnection(userId, connectionData) {
    const query = `
      INSERT INTO salesforce_connections (
        id, user_id, name, consumer_key_ref, consumer_key, consumer_secret,
        instance_url, access_token, refresh_token, token_expires_at, 
        user_info, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, NOW(), NOW())
      RETURNING *
    `;
    
    const values = [
      connectionData.id,
      userId,
      connectionData.name,
      connectionData.consumerKeyRef,
      connectionData.consumerKey || null,
      connectionData.consumerSecret || null,
      connectionData.instanceUrl,
      connectionData.accessToken,
      connectionData.refreshToken,
      connectionData.tokenExpiresAt,
      JSON.stringify(connectionData.userInfo),
      connectionData.status || 'active'
    ];

    const result = await this.pool.query(query, values);
    return result.rows[0];
  }

  async getConnectionsByUserId(userId) {
    const query = `
      SELECT id, name, instance_url, user_info, status, created_at, updated_at
      FROM salesforce_connections 
      WHERE user_id = $1 AND status != 'deleted'
      ORDER BY created_at DESC
    `;
    
    const result = await this.pool.query(query, [userId]);
    return result.rows.map(row => ({
      ...row,
      user_info: typeof row.user_info === 'string' ? JSON.parse(row.user_info) : row.user_info
    }));
  }

  async getConnectionById(connectionId, userId) {
    const query = `
      SELECT * FROM salesforce_connections 
      WHERE id = $1 AND user_id = $2 AND status != 'deleted'
    `;
    
    const result = await this.pool.query(query, [connectionId, userId]);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      user_info: typeof row.user_info === 'string' ? JSON.parse(row.user_info) : row.user_info
    };
  }

  async updateConnection(connectionId, userId, updates) {
    const setClause = [];
    const values = [];
    let paramIndex = 1;

    for (const [key, value] of Object.entries(updates)) {
      if (key === 'user_info') {
        setClause.push(`${key} = $${paramIndex}`);
        values.push(JSON.stringify(value));
      } else {
        setClause.push(`${key} = $${paramIndex}`);
        values.push(value);
      }
      paramIndex++;
    }

    setClause.push(`updated_at = NOW()`);
    values.push(connectionId, userId);

    const query = `
      UPDATE salesforce_connections 
      SET ${setClause.join(', ')}
      WHERE id = $${paramIndex} AND user_id = $${paramIndex + 1}
      RETURNING *
    `;

    const result = await this.pool.query(query, values);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      user_info: typeof row.user_info === 'string' ? JSON.parse(row.user_info) : row.user_info
    };
  }

  async deleteConnection(connectionId, userId) {
    const query = `
      UPDATE salesforce_connections 
      SET status = 'deleted', updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING id
    `;
    
    const result = await this.pool.query(query, [connectionId, userId]);
    return result.rows.length > 0;
  }

  async refreshTokens(connectionId, accessToken, refreshToken, expiresAt) {
    const query = `
      UPDATE salesforce_connections 
      SET access_token = $1, refresh_token = $2, token_expires_at = $3, updated_at = NOW()
      WHERE id = $4
      RETURNING *
    `;
    
    const result = await this.pool.query(query, [accessToken, refreshToken, expiresAt, connectionId]);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      user_info: typeof row.user_info === 'string' ? JSON.parse(row.user_info) : row.user_info
    };
  }

  async updateConnectionName(connectionId, userId, name) {
    const query = `
      UPDATE salesforce_connections 
      SET name = $1, updated_at = NOW()
      WHERE id = $2 AND user_id = $3
      RETURNING *
    `;
    
    const result = await this.pool.query(query, [name, connectionId, userId]);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      user_info: typeof row.user_info === 'string' ? JSON.parse(row.user_info) : row.user_info
    };
  }

  async updateConnectionStatus(connectionId, userId, status) {
    const query = `
      UPDATE salesforce_connections 
      SET status = $1, updated_at = NOW()
      WHERE id = $2 AND user_id = $3
      RETURNING *
    `;
    
    const result = await this.pool.query(query, [status, connectionId, userId]);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      user_info: typeof row.user_info === 'string' ? JSON.parse(row.user_info) : row.user_info
    };
  }

  async updateConnectionTokens(connectionId, userId, accessToken, refreshToken, instanceUrl, userInfo, tokenExpiresAt) {
    const query = `
      UPDATE salesforce_connections
      SET access_token = $1, 
          refresh_token = $2, 
          instance_url = $3, 
          user_info = $4, 
          token_expires_at = $5,
          status = 'active',
          updated_at = NOW()
      WHERE id = $6 AND user_id = $7
      RETURNING *
    `;
    const values = [
      accessToken,
      refreshToken,
      instanceUrl,
      JSON.stringify(userInfo),
      tokenExpiresAt,
      connectionId,
      userId
    ];
    const result = await this.pool.query(query, values);
    if (result.rows.length === 0) return null;
    
    const row = result.rows[0];
    return {
      ...row,
      user_info: typeof row.user_info === 'string' ? JSON.parse(row.user_info) : row.user_info
    };
  }
}

module.exports = ConnectionsDatabase;
