const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

class AuthService {
    constructor() {
        this.jwtSecret = process.env.JWT_SECRET || 'dev-jwt-secret-change-in-production';
        this.jwtExpiresIn = process.env.JWT_EXPIRES_IN || '24h';
        this.saltRounds = 12;
    }

    // Password hashing
    async hashPassword(password) {
        return bcrypt.hash(password, this.saltRounds);
    }

    async verifyPassword(password, hash) {
        return bcrypt.compare(password, hash);
    }

    // JWT token management
    generateToken(payload) {
        return jwt.sign(payload, this.jwtSecret, {
            expiresIn: this.jwtExpiresIn,
            issuer: 'turnkey-platform',
            audience: 'turnkey-platform-users'
        });
    }

    verifyToken(token) {
        try {
            return jwt.verify(token, this.jwtSecret, {
                issuer: 'turnkey-platform',
                audience: 'turnkey-platform-users'
            });
        } catch (error) {
            throw new Error(`Invalid token: ${error.message}`);
        }
    }

    // Token hashing for database storage
    hashToken(token) {
        return crypto.createHash('sha256').update(token).digest('hex');
    }

    // Extract token from Authorization header
    extractTokenFromHeader(authHeader) {
        if (!authHeader) {
            throw new Error('Authorization header missing');
        }

        const parts = authHeader.split(' ');
        if (parts.length !== 2 || parts[0] !== 'Bearer') {
            throw new Error('Authorization header format must be: Bearer <token>');
        }

        return parts[1];
    }

    // Generate secure session token
    generateSessionToken() {
        return crypto.randomBytes(32).toString('hex');
    }

    // Calculate token expiration
    getTokenExpiration() {
        const expiresIn = this.jwtExpiresIn;
        let milliseconds;

        if (expiresIn.endsWith('h')) {
            milliseconds = parseInt(expiresIn) * 60 * 60 * 1000;
        } else if (expiresIn.endsWith('d')) {
            milliseconds = parseInt(expiresIn) * 24 * 60 * 60 * 1000;
        } else if (expiresIn.endsWith('m')) {
            milliseconds = parseInt(expiresIn) * 60 * 1000;
        } else {
            milliseconds = parseInt(expiresIn) * 1000; // assume seconds
        }

        return new Date(Date.now() + milliseconds);
    }

    // Validate password strength
    validatePasswordStrength(password) {
        const minLength = 8;
        const hasUpperCase = /[A-Z]/.test(password);
        const hasLowerCase = /[a-z]/.test(password);
        const hasNumbers = /\d/.test(password);
        const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

        const errors = [];

        if (password.length < minLength) {
            errors.push(`Password must be at least ${minLength} characters long`);
        }
        if (!hasUpperCase) {
            errors.push('Password must contain at least one uppercase letter');
        }
        if (!hasLowerCase) {
            errors.push('Password must contain at least one lowercase letter');
        }
        if (!hasNumbers) {
            errors.push('Password must contain at least one number');
        }
        if (!hasSpecialChar) {
            errors.push('Password must contain at least one special character');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    // Rate limiting helpers
    generateRateLimitKey(ip, email) {
        return `auth_attempts:${ip}:${email || 'anonymous'}`;
    }
}

module.exports = new AuthService();
