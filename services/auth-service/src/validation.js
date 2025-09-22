const Joi = require('joi');

// Email validation schema
const emailSchema = Joi.string()
    .email({ tlds: { allow: false } })
    .min(5)
    .max(255)
    .required()
    .messages({
        'string.email': 'Please provide a valid email address',
        'string.min': 'Email must be at least 5 characters long',
        'string.max': 'Email must not exceed 255 characters',
        'any.required': 'Email is required'
    });

// Password validation schema
const passwordSchema = Joi.string()
    .min(8)
    .max(128)
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>])/)
    .required()
    .messages({
        'string.min': 'Password must be at least 8 characters long',
        'string.max': 'Password must not exceed 128 characters',
        'string.pattern.base': 'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character',
        'any.required': 'Password is required'
    });

// Registration validation schema
const registerSchema = Joi.object({
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: Joi.string()
        .valid(Joi.ref('password'))
        .required()
        .messages({
            'any.only': 'Password confirmation does not match password',
            'any.required': 'Password confirmation is required'
        })
});

// Login validation schema
const loginSchema = Joi.object({
    email: emailSchema,
    password: Joi.string()
        .min(1)
        .max(128)
        .required()
        .messages({
            'string.min': 'Password is required',
            'string.max': 'Password must not exceed 128 characters',
            'any.required': 'Password is required'
        })
});

// Password change validation schema
const changePasswordSchema = Joi.object({
    currentPassword: Joi.string()
        .min(1)
        .max(128)
        .required()
        .messages({
            'string.min': 'Current password is required',
            'any.required': 'Current password is required'
        }),
    newPassword: passwordSchema,
    confirmNewPassword: Joi.string()
        .valid(Joi.ref('newPassword'))
        .required()
        .messages({
            'any.only': 'New password confirmation does not match new password',
            'any.required': 'New password confirmation is required'
        })
});

// Password reset request schema
const resetPasswordRequestSchema = Joi.object({
    email: emailSchema
});

// Password reset schema
const resetPasswordSchema = Joi.object({
    token: Joi.string()
        .min(1)
        .max(255)
        .required()
        .messages({
            'any.required': 'Reset token is required'
        }),
    newPassword: passwordSchema,
    confirmNewPassword: Joi.string()
        .valid(Joi.ref('newPassword'))
        .required()
        .messages({
            'any.only': 'Password confirmation does not match new password',
            'any.required': 'Password confirmation is required'
        })
});

// MFA validation schemas
const mfaEnableSchema = Joi.object({
    code: Joi.string()
        .length(6)
        .pattern(/^\d{6}$/)
        .required()
        .messages({
            'string.length': 'Verification code must be 6 digits',
            'string.pattern.base': 'Verification code must contain only numbers',
            'any.required': 'Verification code is required'
        })
});

const mfaVerifySchema = Joi.object({
    code: Joi.string()
        .length(6)
        .pattern(/^\d{6}$/)
        .required()
        .messages({
            'string.length': 'Verification code must be 6 digits',
            'string.pattern.base': 'Verification code must contain only numbers',
            'any.required': 'Verification code is required'
        })
});

// Validation middleware factory
const validate = (schema) => {
    return (req, res, next) => {
        const { error, value } = schema.validate(req.body, {
            abortEarly: false,
            stripUnknown: true
        });

        if (error) {
            const errors = error.details.map(detail => ({
                field: detail.path.join('.'),
                message: detail.message
            }));

            return res.status(400).json({
                error: 'Validation failed',
                message: 'Please check your input and try again',
                details: errors
            });
        }

        req.validatedData = value;
        next();
    };
};

// Common validation helpers
const validateUUID = (id) => {
    const uuidSchema = Joi.string().uuid({ version: 'uuidv4' });
    const { error } = uuidSchema.validate(id);
    return !error;
};

const sanitizeEmail = (email) => {
    return email.toLowerCase().trim();
};

module.exports = {
    schemas: {
        register: registerSchema,
        login: loginSchema,
        changePassword: changePasswordSchema,
        resetPasswordRequest: resetPasswordRequestSchema,
        resetPassword: resetPasswordSchema,
        mfaEnable: mfaEnableSchema,
        mfaVerify: mfaVerifySchema
    },
    validate,
    validateUUID,
    sanitizeEmail
};
