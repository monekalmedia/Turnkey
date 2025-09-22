const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
require('dotenv').config();

// Import custom modules
const database = require('./database');
const authService = require('./auth');
const emailService = require('./email');
const { validate, sanitizeEmail, validateUUID } = require('./validation');
const { authenticate, optionalAuth, errorHandler, requestLogger, rateLimit } = require('./middleware');

const app = express();
const PORT = process.env.PORT || 4001;

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(requestLogger);

// Health check endpoints
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'healthy', service: 'auth-service' });
});

app.get('/ready', async (req, res) => {
    try {
        // Check database connection
        await database.query('SELECT 1');
        res.status(200).json({ status: 'ready', service: 'auth-service' });
    } catch (error) {
        res.status(503).json({ 
            status: 'not ready', 
            service: 'auth-service',
            error: 'Database connection failed'
        });
    }
});

// Auth routes with rate limiting
app.post('/api/auth/register', 
    rateLimit({ max: 3, windowMs: 15 * 60 * 1000 }), // 3 attempts per 15 minutes
    validate(require('./validation').schemas.register),
    async (req, res, next) => {
        try {
            const { email, password } = req.validatedData;
            const sanitizedEmail = sanitizeEmail(email);
            
            // Check if user already exists
            const existingUser = await database.findUserByEmail(sanitizedEmail);
            if (existingUser) {
                return res.status(409).json({
                    error: 'Registration failed',
                    message: 'Email address is already registered'
                });
            }
            
            // Hash password
            const passwordHash = await authService.hashPassword(password);
            
            // Create user
            const user = await database.createUser(sanitizedEmail, passwordHash);
            
            // Generate JWT token
            const token = authService.generateToken({
                userId: user.id,
                email: user.email
            });
            
            // Store session in database
            const tokenHash = authService.hashToken(token);
            const expiresAt = authService.getTokenExpiration();
            const session = await database.createSession(user.id, tokenHash, expiresAt);
            
            // Send welcome email (don't fail registration if email fails)
            try {
                await emailService.sendWelcomeEmail(user.email, user.email.split('@')[0]);
            } catch (emailError) {
                console.error('Failed to send welcome email:', emailError);
            }
            
            res.status(201).json({
                message: 'User registered successfully',
                user: {
                    id: user.id,
                    email: user.email,
                    createdAt: user.created_at
                },
                token,
                expiresAt
            });
            
        } catch (error) {
            next(error);
        }
    }
);

app.post('/api/auth/login',
    rateLimit({ max: 5, windowMs: 15 * 60 * 1000 }), // 5 attempts per 15 minutes
    validate(require('./validation').schemas.login),
    async (req, res, next) => {
        try {
            const { email, password } = req.validatedData;
            const sanitizedEmail = sanitizeEmail(email);
            
            // Find user
            const user = await database.findUserByEmail(sanitizedEmail);
            if (!user) {
                return res.status(401).json({
                    error: 'Authentication failed',
                    message: 'Invalid email or password'
                });
            }
            
            // Check if user is active
            if (!user.is_active) {
                return res.status(401).json({
                    error: 'Authentication failed',
                    message: 'Account is deactivated'
                });
            }
            
            // Verify password
            const isValidPassword = await authService.verifyPassword(password, user.password_hash);
            if (!isValidPassword) {
                return res.status(401).json({
                    error: 'Authentication failed',
                    message: 'Invalid email or password'
                });
            }
            
            // Generate JWT token
            const token = authService.generateToken({
                userId: user.id,
                email: user.email
            });
            
            // Store session in database
            const tokenHash = authService.hashToken(token);
            const expiresAt = authService.getTokenExpiration();
            const session = await database.createSession(user.id, tokenHash, expiresAt);
            
            res.status(200).json({
                message: 'Login successful',
                user: {
                    id: user.id,
                    email: user.email
                },
                token,
                expiresAt
            });
            
        } catch (error) {
            next(error);
        }
    }
);

app.post('/api/auth/logout', authenticate, async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        const token = authService.extractTokenFromHeader(authHeader);
        const tokenHash = authService.hashToken(token);
        
        // Delete session from database
        await database.deleteSession(tokenHash);
        
        res.status(200).json({ message: 'Logout successful' });
    } catch (error) {
        next(error);
    }
});

app.post('/api/auth/logout-all', authenticate, async (req, res, next) => {
    try {
        // Delete all sessions for the user
        const deletedCount = await database.deleteUserSessions(req.user.id);
        
        res.status(200).json({ 
            message: 'Logged out from all devices',
            sessionsTerminated: deletedCount
        });
    } catch (error) {
        next(error);
    }
});

app.get('/api/auth/me', authenticate, async (req, res, next) => {
    try {
        const user = await database.findUserById(req.user.id);
        if (!user) {
            return res.status(404).json({
                error: 'User not found',
                message: 'User account no longer exists'
            });
        }
        
        res.status(200).json({
            user: {
                id: user.id,
                email: user.email,
                isActive: user.is_active,
                createdAt: user.created_at,
                updatedAt: user.updated_at
            }
        });
    } catch (error) {
        next(error);
    }
});

app.post('/api/auth/change-password', 
    authenticate,
    validate(require('./validation').schemas.changePassword),
    async (req, res, next) => {
        try {
            const { currentPassword, newPassword } = req.validatedData;
            
            // Get current user
            const user = await database.findUserById(req.user.id);
            if (!user) {
                return res.status(404).json({
                    error: 'User not found',
                    message: 'User account no longer exists'
                });
            }
            
            // Verify current password
            const isValidPassword = await authService.verifyPassword(currentPassword, user.password_hash);
            if (!isValidPassword) {
                return res.status(400).json({
                    error: 'Password change failed',
                    message: 'Current password is incorrect'
                });
            }
            
            // Hash new password
            const newPasswordHash = await authService.hashPassword(newPassword);
            
            // Update password
            await database.updateUserPassword(user.id, newPasswordHash);
            
            // Invalidate all sessions except current one
            const authHeader = req.headers.authorization;
            const currentToken = authService.extractTokenFromHeader(authHeader);
            const currentTokenHash = authService.hashToken(currentToken);
            
            // Delete all sessions for user
            await database.deleteUserSessions(user.id);
            
            // Recreate current session
            const expiresAt = authService.getTokenExpiration();
            await database.createSession(user.id, currentTokenHash, expiresAt);
            
            res.status(200).json({
                message: 'Password changed successfully',
                note: 'All other sessions have been terminated'
            });
            
        } catch (error) {
            next(error);
        }
    }
);

// Token validation endpoint (for other services)
app.post('/api/auth/validate', async (req, res, next) => {
    try {
        const { token } = req.body;
        
        if (!token) {
            return res.status(400).json({
                error: 'Validation failed',
                message: 'Token is required'
            });
        }
        
        // Verify JWT token
        const decoded = authService.verifyToken(token);
        
        // Check session in database
        const tokenHash = authService.hashToken(token);
        const session = await database.findValidSession(tokenHash);
        
        if (!session) {
            return res.status(401).json({
                error: 'Validation failed',
                message: 'Invalid or expired session'
            });
        }
        
        res.status(200).json({
            valid: true,
            user: {
                id: session.user_id,
                email: session.email
            },
            expiresAt: session.expires_at
        });
        
    } catch (error) {
        if (error.message.includes('Invalid token')) {
            return res.status(401).json({
                valid: false,
                error: 'Invalid token'
            });
        }
        next(error);
    }
});

// Password reset request
app.post('/api/auth/forgot-password',
    rateLimit({ max: 10, windowMs: 5 * 60 * 1000 }), // 10 attempts per 5 minutes (dev-friendly)
    validate(require('./validation').schemas.resetPasswordRequest),
    async (req, res, next) => {
        try {
            const { email } = req.validatedData;
            const sanitizedEmail = sanitizeEmail(email);
            
            // Always return success to prevent email enumeration
            const successResponse = {
                message: 'If an account with that email exists, a password reset link has been sent.',
                note: 'Please check your email for further instructions.'
            };
            
            // Find user
            const user = await database.findUserByEmail(sanitizedEmail);
            if (!user || !user.is_active) {
                // Still return success to prevent enumeration
                return res.status(200).json(successResponse);
            }
            
            // Generate reset token (6-hour expiration)
            const resetToken = authService.generateSessionToken();
            const tokenHash = authService.hashToken(resetToken);
            const expiresAt = new Date(Date.now() + 6 * 60 * 60 * 1000); // 6 hours
            
            // Store reset token
            await database.createPasswordResetToken(user.id, tokenHash, expiresAt);
            
            // Send password reset email
            try {
                await emailService.sendPasswordResetEmail(user.email, resetToken);
            } catch (emailError) {
                console.error('Failed to send password reset email:', emailError);
                // Don't fail the request if email fails - still return success to prevent enumeration
            }
            
            res.status(200).json(successResponse);
            
        } catch (error) {
            next(error);
        }
    }
);

// Password reset
app.post('/api/auth/reset-password',
    rateLimit({ max: 5, windowMs: 15 * 60 * 1000 }), // 5 attempts per 15 minutes
    validate(require('./validation').schemas.resetPassword),
    async (req, res, next) => {
        try {
            const { token, newPassword } = req.validatedData;
            
            // Find and validate reset token
            const tokenHash = authService.hashToken(token);
            const resetToken = await database.findValidPasswordResetToken(tokenHash);
            
            if (!resetToken) {
                return res.status(400).json({
                    error: 'Password reset failed',
                    message: 'Invalid or expired reset token'
                });
            }
            
            // Hash new password
            const passwordHash = await authService.hashPassword(newPassword);
            
            // Update password
            await database.updateUserPassword(resetToken.user_id, passwordHash);
            
            // Mark token as used
            await database.markPasswordResetTokenAsUsed(tokenHash);
            
            // Invalidate all existing sessions for the user
            await database.deleteUserSessions(resetToken.user_id);
            
            res.status(200).json({
                message: 'Password reset successfully',
                note: 'Please log in with your new password. All existing sessions have been terminated.'
            });
            
        } catch (error) {
            next(error);
        }
    }
);

// MFA Status endpoint
app.get('/api/auth/mfa/status', authenticate, async (req, res, next) => {
    try {
        const mfaConfig = await database.getMFAConfig(req.user.id);
        
        if (!mfaConfig) {
            return res.status(200).json({
                enabled: false,
                method: null,
                backupCodes: [],
                lastUsed: null
            });
        }

        res.status(200).json({
            enabled: mfaConfig.enabled,
            method: mfaConfig.enabled ? 'totp' : null,
            backupCodes: mfaConfig.backup_codes || [],
            lastUsed: mfaConfig.last_used
        });
    } catch (error) {
        next(error);
    }
});

// Enable MFA endpoint
app.post('/api/auth/mfa/enable',
    authenticate,
    validate(require('./validation').schemas.mfaEnable),
    async (req, res, next) => {
        try {
            const { code } = req.validatedData;
            const userId = req.user.id;
            
            // Generate secret and backup codes (mock implementation)
            const secret = 'JBSWY3DPEHPK3PXP'; // In real app, use speakeasy.generateSecret()
            const backupCodes = [
                '1234-5678', '2345-6789', '3456-7890', '4567-8901',
                '5678-9012', '6789-0123', '7890-1234', '8901-2345'
            ];
            
            // In real implementation, verify the TOTP code against the secret
            // const verified = speakeasy.totp.verify({
            //     secret: secret,
            //     encoding: 'base32',
            //     token: code,
            //     window: 1
            // });
            
            // Mock verification (accept any 6-digit code)
            const verified = /^\d{6}$/.test(code);
            
            if (!verified) {
                return res.status(400).json({
                    error: 'Invalid verification code',
                    message: 'The verification code you entered is incorrect'
                });
            }
            
            // Enable MFA
            await database.enableMFA(userId, secret, backupCodes);
            
            res.status(200).json({
                message: 'Multi-factor authentication enabled successfully',
                backupCodes: backupCodes
            });
            
        } catch (error) {
            next(error);
        }
    }
);

// Disable MFA endpoint
app.post('/api/auth/mfa/disable', authenticate, async (req, res, next) => {
    try {
        const userId = req.user.id;
        await database.disableMFA(userId);
        
        res.status(200).json({
            message: 'Multi-factor authentication disabled successfully'
        });
    } catch (error) {
        next(error);
    }
});

// Regenerate backup codes
app.post('/api/auth/mfa/backup-codes/regenerate', authenticate, async (req, res, next) => {
    try {
        const userId = req.user.id;
        const newBackupCodes = [
            '1234-5678', '2345-6789', '3456-7890', '4567-8901',
            '5678-9012', '6789-0123', '7890-1234', '8901-2345'
        ];
        
        await database.regenerateBackupCodes(userId, newBackupCodes);
        
        res.status(200).json({
            message: 'New backup codes generated successfully',
            backupCodes: newBackupCodes
        });
    } catch (error) {
        next(error);
    }
});

// Cleanup expired sessions and tokens (maintenance endpoint)
app.post('/api/auth/cleanup', async (req, res, next) => {
    try {
        const cleanedSessions = await database.cleanupExpiredSessions();
        const cleanedTokens = await database.cleanupExpiredPasswordResetTokens();
        res.status(200).json({
            message: 'Cleanup completed',
            expiredSessionsRemoved: cleanedSessions,
            expiredResetTokensRemoved: cleanedTokens
        });
    } catch (error) {
        next(error);
    }
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Graceful shutdown
process.on('SIGINT', async () => {
    console.log('Shutting down auth service...');
    await database.close();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('Shutting down auth service...');
    await database.close();
    process.exit(0);
});

// Periodic session and token cleanup (every hour)
setInterval(async () => {
    try {
        await database.cleanupExpiredSessions();
        await database.cleanupExpiredPasswordResetTokens();
    } catch (error) {
        console.error('Cleanup error:', error);
    }
}, 60 * 60 * 1000);

app.listen(PORT, () => {
    console.log(`🔐 Auth service running on port ${PORT}`);
    console.log(`📊 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`🗄️ Database: ${process.env.DATABASE_URL ? 'Connected' : 'Using default connection'}`);
});