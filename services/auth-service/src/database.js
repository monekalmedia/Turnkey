const { Pool } = require('pg');

class Database {
    constructor() {
        this.pool = new Pool({
            connectionString: process.env.DATABASE_URL,
            ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
        });
        
        this.pool.on('error', (err) => {
            console.error('Unexpected error on idle client', err);
        });
    }

    async query(text, params) {
        const start = Date.now();
        try {
            const res = await this.pool.query(text, params);
            const duration = Date.now() - start;
            console.log('Executed query', { text, duration, rows: res.rowCount });
            return res;
        } catch (error) {
            console.error('Database query error:', { text, error: error.message });
            throw error;
        }
    }

    async getClient() {
        return this.pool.connect();
    }

    async close() {
        await this.pool.end();
    }

    // User management queries
    async findUserByEmail(email) {
        const query = 'SELECT * FROM users WHERE email = $1';
        const result = await this.query(query, [email]);
        return result.rows[0];
    }

    async findUserById(id) {
        const query = 'SELECT * FROM users WHERE id = $1';
        const result = await this.query(query, [id]);
        return result.rows[0];
    }

    async createUser(email, passwordHash) {
        const query = `
            INSERT INTO users (email, password_hash, is_active, created_at, updated_at)
            VALUES ($1, $2, true, NOW(), NOW())
            RETURNING id, email, is_active, created_at
        `;
        const result = await this.query(query, [email, passwordHash]);
        return result.rows[0];
    }

    async updateUserPassword(userId, passwordHash) {
        const query = `
            UPDATE users 
            SET password_hash = $1, updated_at = NOW()
            WHERE id = $2
            RETURNING id, email, updated_at
        `;
        const result = await this.query(query, [passwordHash, userId]);
        return result.rows[0];
    }

    async deactivateUser(userId) {
        const query = `
            UPDATE users 
            SET is_active = false, updated_at = NOW()
            WHERE id = $1
            RETURNING id, email, is_active
        `;
        const result = await this.query(query, [userId]);
        return result.rows[0];
    }

    // Session management queries
    async createSession(userId, tokenHash, expiresAt) {
        const query = `
            INSERT INTO user_sessions (user_id, token_hash, expires_at, created_at)
            VALUES ($1, $2, $3, NOW())
            RETURNING id, created_at
        `;
        const result = await this.query(query, [userId, tokenHash, expiresAt]);
        return result.rows[0];
    }

    async findValidSession(tokenHash) {
        const query = `
            SELECT us.*, u.email, u.is_active
            FROM user_sessions us
            JOIN users u ON us.user_id = u.id
            WHERE us.token_hash = $1 
            AND us.expires_at > NOW()
            AND u.is_active = true
        `;
        const result = await this.query(query, [tokenHash]);
        return result.rows[0];
    }

    async deleteSession(tokenHash) {
        const query = 'DELETE FROM user_sessions WHERE token_hash = $1';
        const result = await this.query(query, [tokenHash]);
        return result.rowCount > 0;
    }

    async deleteUserSessions(userId) {
        const query = 'DELETE FROM user_sessions WHERE user_id = $1';
        const result = await this.query(query, [userId]);
        return result.rowCount;
    }

    async cleanupExpiredSessions() {
        const query = 'DELETE FROM user_sessions WHERE expires_at < NOW()';
        const result = await this.query(query);
        console.log(`Cleaned up ${result.rowCount} expired sessions`);
        return result.rowCount;
    }

    // Password reset queries
    async createPasswordResetToken(userId, tokenHash, expiresAt) {
        // First, delete any existing reset tokens for this user
        await this.query('DELETE FROM password_reset_tokens WHERE user_id = $1', [userId]);
        
        const query = `
            INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, created_at)
            VALUES ($1, $2, $3, NOW())
            RETURNING id, created_at
        `;
        const result = await this.query(query, [userId, tokenHash, expiresAt]);
        return result.rows[0];
    }

    async findValidPasswordResetToken(tokenHash) {
        const query = `
            SELECT prt.*, u.email, u.id as user_id
            FROM password_reset_tokens prt
            JOIN users u ON prt.user_id = u.id
            WHERE prt.token_hash = $1 
            AND prt.expires_at > NOW()
            AND prt.used_at IS NULL
            AND u.is_active = true
        `;
        const result = await this.query(query, [tokenHash]);
        return result.rows[0];
    }

    async markPasswordResetTokenAsUsed(tokenHash) {
        const query = `
            UPDATE password_reset_tokens 
            SET used_at = NOW()
            WHERE token_hash = $1
            RETURNING id
        `;
        const result = await this.query(query, [tokenHash]);
        return result.rowCount > 0;
    }

    async cleanupExpiredPasswordResetTokens() {
        const query = 'DELETE FROM password_reset_tokens WHERE expires_at < NOW()';
        const result = await this.query(query);
        console.log(`Cleaned up ${result.rowCount} expired password reset tokens`);
        return result.rowCount;
    }

    // MFA queries
    async enableMFA(userId, secret, backupCodes) {
        const query = `
            INSERT INTO user_mfa (user_id, secret, backup_codes, enabled, created_at)
            VALUES ($1, $2, $3, true, NOW())
            ON CONFLICT (user_id) 
            DO UPDATE SET secret = $2, backup_codes = $3, enabled = true, updated_at = NOW()
            RETURNING id, enabled, created_at
        `;
        const result = await this.query(query, [userId, secret, JSON.stringify(backupCodes)]);
        return result.rows[0];
    }

    async disableMFA(userId) {
        const query = `
            UPDATE user_mfa 
            SET enabled = false, updated_at = NOW()
            WHERE user_id = $1
            RETURNING id
        `;
        const result = await this.query(query, [userId]);
        return result.rowCount > 0;
    }

    async getMFAConfig(userId) {
        const query = `
            SELECT secret, backup_codes, enabled, created_at, updated_at, last_used
            FROM user_mfa
            WHERE user_id = $1
        `;
        const result = await this.query(query, [userId]);
        if (result.rows[0] && result.rows[0].backup_codes) {
            result.rows[0].backup_codes = JSON.parse(result.rows[0].backup_codes);
        }
        return result.rows[0];
    }

    async updateMFALastUsed(userId) {
        const query = `
            UPDATE user_mfa 
            SET last_used = NOW(), updated_at = NOW()
            WHERE user_id = $1
            RETURNING last_used
        `;
        const result = await this.query(query, [userId]);
        return result.rows[0];
    }

    async regenerateBackupCodes(userId, backupCodes) {
        const query = `
            UPDATE user_mfa 
            SET backup_codes = $2, updated_at = NOW()
            WHERE user_id = $1
            RETURNING id
        `;
        const result = await this.query(query, [userId, JSON.stringify(backupCodes)]);
        return result.rowCount > 0;
    }

    async useBackupCode(userId, codeIndex) {
        const mfaConfig = await this.getMFAConfig(userId);
        if (!mfaConfig || !mfaConfig.backup_codes) return false;
        
        const backupCodes = [...mfaConfig.backup_codes];
        if (codeIndex >= 0 && codeIndex < backupCodes.length) {
            backupCodes[codeIndex] = null; // Mark as used
            
            const query = `
                UPDATE user_mfa 
                SET backup_codes = $2, last_used = NOW(), updated_at = NOW()
                WHERE user_id = $1
                RETURNING id
            `;
            const result = await this.query(query, [userId, JSON.stringify(backupCodes)]);
            return result.rowCount > 0;
        }
        return false;
    }
}

module.exports = new Database();
