const authService = require('../auth');

describe('AuthService', () => {
    describe('Password hashing', () => {
        test('should hash password correctly', async () => {
            const password = 'TestPassword123!';
            const hash = await authService.hashPassword(password);
            
            expect(hash).toBeDefined();
            expect(hash).not.toBe(password);
            expect(hash.length).toBeGreaterThan(50);
        });
        
        test('should verify password correctly', async () => {
            const password = 'TestPassword123!';
            const hash = await authService.hashPassword(password);
            
            const isValid = await authService.verifyPassword(password, hash);
            expect(isValid).toBe(true);
            
            const isInvalid = await authService.verifyPassword('WrongPassword', hash);
            expect(isInvalid).toBe(false);
        });
    });
    
    describe('JWT token management', () => {
        test('should generate valid JWT token', () => {
            const payload = { userId: '123', email: 'test@example.com' };
            const token = authService.generateToken(payload);
            
            expect(token).toBeDefined();
            expect(typeof token).toBe('string');
            expect(token.split('.').length).toBe(3); // JWT has 3 parts
        });
        
        test('should verify JWT token correctly', () => {
            const payload = { userId: '123', email: 'test@example.com' };
            const token = authService.generateToken(payload);
            
            const decoded = authService.verifyToken(token);
            expect(decoded.userId).toBe(payload.userId);
            expect(decoded.email).toBe(payload.email);
            expect(decoded.iss).toBe('turnkey-platform');
            expect(decoded.aud).toBe('turnkey-platform-users');
        });
        
        test('should reject invalid JWT token', () => {
            expect(() => {
                authService.verifyToken('invalid.token.here');
            }).toThrow('Invalid token');
        });
    });
    
    describe('Token extraction', () => {
        test('should extract token from Bearer header', () => {
            const token = 'abc123def456';
            const authHeader = `Bearer ${token}`;
            
            const extracted = authService.extractTokenFromHeader(authHeader);
            expect(extracted).toBe(token);
        });
        
        test('should throw error for missing header', () => {
            expect(() => {
                authService.extractTokenFromHeader();
            }).toThrow('Authorization header missing');
        });
        
        test('should throw error for invalid format', () => {
            expect(() => {
                authService.extractTokenFromHeader('Invalid format');
            }).toThrow('Authorization header format must be: Bearer <token>');
        });
    });
    
    describe('Password validation', () => {
        test('should validate strong password', () => {
            const result = authService.validatePasswordStrength('StrongPass123!');
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
        
        test('should reject weak passwords', () => {
            const testCases = [
                { password: '123', expectedErrors: 5 },
                { password: 'password', expectedErrors: 3 },
                { password: 'PASSWORD', expectedErrors: 3 },
                { password: 'Password', expectedErrors: 2 },
                { password: 'Password123', expectedErrors: 1 }
            ];
            
            testCases.forEach(({ password, expectedErrors }) => {
                const result = authService.validatePasswordStrength(password);
                expect(result.isValid).toBe(false);
                expect(result.errors).toHaveLength(expectedErrors);
            });
        });
    });
    
    describe('Token hashing', () => {
        test('should hash token consistently', () => {
            const token = 'test-token-123';
            const hash1 = authService.hashToken(token);
            const hash2 = authService.hashToken(token);
            
            expect(hash1).toBe(hash2);
            expect(hash1).toHaveLength(64); // SHA256 hex length
        });
        
        test('should produce different hashes for different tokens', () => {
            const hash1 = authService.hashToken('token1');
            const hash2 = authService.hashToken('token2');
            
            expect(hash1).not.toBe(hash2);
        });
    });
});
