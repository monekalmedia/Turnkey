const authService = require('./auth');
const database = require('./database');

// Authentication middleware
const authenticate = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        const token = authService.extractTokenFromHeader(authHeader);
        
        // Verify JWT token
        const decoded = authService.verifyToken(token);
        
        // Check if session exists in database
        const tokenHash = authService.hashToken(token);
        const session = await database.findValidSession(tokenHash);
        
        if (!session) {
            return res.status(401).json({
                error: 'Authentication failed',
                message: 'Session not found or expired'
            });
        }
        
        // Attach user info to request
        req.user = {
            id: session.user_id,
            email: session.email,
            sessionId: session.id
        };
        
        next();
    } catch (error) {
        console.error('Authentication error:', error.message);
        
        if (error.message.includes('Invalid token')) {
            return res.status(401).json({
                error: 'Authentication failed',
                message: 'Invalid or expired token'
            });
        }
        
        return res.status(401).json({
            error: 'Authentication failed',
            message: 'Please log in to access this resource'
        });
    }
};

// Optional authentication middleware (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader) {
            return next();
        }
        
        const token = authService.extractTokenFromHeader(authHeader);
        const decoded = authService.verifyToken(token);
        
        const tokenHash = authService.hashToken(token);
        const session = await database.findValidSession(tokenHash);
        
        if (session) {
            req.user = {
                id: session.user_id,
                email: session.email,
                sessionId: session.id
            };
        }
        
        next();
    } catch (error) {
        // Silently fail for optional auth
        next();
    }
};

// Error handling middleware
const errorHandler = (err, req, res, next) => {
    console.error('Error:', {
        message: err.message,
        stack: err.stack,
        url: req.url,
        method: req.method,
        ip: req.ip,
        userAgent: req.get('User-Agent')
    });
    
    // Database connection errors
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
        return res.status(503).json({
            error: 'Service unavailable',
            message: 'Database connection failed. Please try again later.'
        });
    }
    
    // Database constraint violations
    if (err.code === '23505') { // Unique constraint violation
        return res.status(409).json({
            error: 'Conflict',
            message: 'Email address is already registered'
        });
    }
    
    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({
            error: 'Authentication failed',
            message: 'Invalid token'
        });
    }
    
    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({
            error: 'Authentication failed',
            message: 'Token has expired'
        });
    }
    
    // Validation errors (handled by Joi middleware)
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            error: 'Validation failed',
            message: err.message
        });
    }
    
    // Default server error
    if (process.env.NODE_ENV === 'production') {
        return res.status(500).json({
            error: 'Internal server error',
            message: 'Something went wrong. Please try again later.'
        });
    } else {
        return res.status(500).json({
            error: 'Internal server error',
            message: err.message,
            stack: err.stack
        });
    }
};

// Request logging middleware
const requestLogger = (req, res, next) => {
    const start = Date.now();
    
    res.on('finish', () => {
        const duration = Date.now() - start;
        const logData = {
            method: req.method,
            url: req.url,
            statusCode: res.statusCode,
            duration: `${duration}ms`,
            ip: req.ip,
            userAgent: req.get('User-Agent'),
            userId: req.user?.id || 'anonymous'
        };
        
        if (res.statusCode >= 400) {
            console.error('HTTP Error:', logData);
        } else {
            console.log('HTTP Request:', logData);
        }
    });
    
    next();
};

// Rate limiting middleware (basic implementation)
const rateLimitStore = new Map();

const rateLimit = (options = {}) => {
    const {
        windowMs = 15 * 60 * 1000, // 15 minutes
        max = 5, // 5 attempts per window
        message = 'Too many requests, please try again later'
    } = options;
    
    return (req, res, next) => {
        const key = `${req.ip}:${req.body?.email || 'anonymous'}`;
        const now = Date.now();
        
        // Clean up old entries
        for (const [k, v] of rateLimitStore.entries()) {
            if (now - v.resetTime > windowMs) {
                rateLimitStore.delete(k);
            }
        }
        
        const record = rateLimitStore.get(key) || { count: 0, resetTime: now };
        
        if (now - record.resetTime > windowMs) {
            record.count = 0;
            record.resetTime = now;
        }
        
        record.count++;
        rateLimitStore.set(key, record);
        
        if (record.count > max) {
            return res.status(429).json({
                error: 'Too many requests',
                message,
                retryAfter: Math.ceil((windowMs - (now - record.resetTime)) / 1000)
            });
        }
        
        next();
    };
};

module.exports = {
    authenticate,
    optionalAuth,
    errorHandler,
    requestLogger,
    rateLimit
};
