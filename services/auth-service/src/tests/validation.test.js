const { schemas, sanitizeEmail, validateUUID } = require('../validation');

describe('Validation', () => {
    describe('Email sanitization', () => {
        test('should convert email to lowercase and trim', () => {
            expect(sanitizeEmail('  TEST@EXAMPLE.COM  ')).toBe('test@example.com');
            expect(sanitizeEmail('User@Domain.ORG')).toBe('user@domain.org');
        });
    });
    
    describe('UUID validation', () => {
        test('should validate correct UUIDs', () => {
            const validUUIDs = [
                '123e4567-e89b-12d3-a456-426614174000',
                'f47ac10b-58cc-4372-a567-0e02b2c3d479',
                '6ba7b810-9dad-11d1-80b4-00c04fd430c8'
            ];
            
            validUUIDs.forEach(uuid => {
                expect(validateUUID(uuid)).toBe(true);
            });
        });
        
        test('should reject invalid UUIDs', () => {
            const invalidUUIDs = [
                'not-a-uuid',
                '123',
                '123e4567-e89b-12d3-a456-42661417400',  // too short
                '123e4567-e89b-12d3-a456-4266141740000', // too long
                '123e4567-e89b-12d3-a456-42661417400g'   // invalid character
            ];
            
            invalidUUIDs.forEach(uuid => {
                expect(validateUUID(uuid)).toBe(false);
            });
        });
    });
    
    describe('Registration schema', () => {
        test('should validate correct registration data', () => {
            const validData = {
                email: 'test@example.com',
                password: 'StrongPass123!',
                confirmPassword: 'StrongPass123!'
            };
            
            const { error } = schemas.register.validate(validData);
            expect(error).toBeUndefined();
        });
        
        test('should reject invalid registration data', () => {
            const testCases = [
                {
                    data: { email: 'invalid-email', password: 'StrongPass123!', confirmPassword: 'StrongPass123!' },
                    expectedError: 'email'
                },
                {
                    data: { email: 'test@example.com', password: 'weak', confirmPassword: 'weak' },
                    expectedError: 'password'
                },
                {
                    data: { email: 'test@example.com', password: 'StrongPass123!', confirmPassword: 'Different123!' },
                    expectedError: 'confirmPassword'
                }
            ];
            
            testCases.forEach(({ data, expectedError }) => {
                const { error } = schemas.register.validate(data);
                expect(error).toBeDefined();
                expect(error.details.some(detail => detail.path.includes(expectedError))).toBe(true);
            });
        });
    });
    
    describe('Login schema', () => {
        test('should validate correct login data', () => {
            const validData = {
                email: 'test@example.com',
                password: 'anypassword'
            };
            
            const { error } = schemas.login.validate(validData);
            expect(error).toBeUndefined();
        });
        
        test('should reject missing fields', () => {
            const { error: emailError } = schemas.login.validate({ password: 'test' });
            expect(emailError).toBeDefined();
            
            const { error: passwordError } = schemas.login.validate({ email: 'test@example.com' });
            expect(passwordError).toBeDefined();
        });
    });
    
    describe('Change password schema', () => {
        test('should validate correct password change data', () => {
            const validData = {
                currentPassword: 'oldpassword',
                newPassword: 'NewStrongPass123!',
                confirmNewPassword: 'NewStrongPass123!'
            };
            
            const { error } = schemas.changePassword.validate(validData);
            expect(error).toBeUndefined();
        });
        
        test('should reject mismatched password confirmation', () => {
            const invalidData = {
                currentPassword: 'oldpassword',
                newPassword: 'NewStrongPass123!',
                confirmNewPassword: 'DifferentPass123!'
            };
            
            const { error } = schemas.changePassword.validate(invalidData);
            expect(error).toBeDefined();
            expect(error.details.some(detail => detail.message.includes('confirmation does not match'))).toBe(true);
        });
    });
});
