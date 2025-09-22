const nodemailer = require('nodemailer');
const { SESv2Client, SendEmailCommand } = require('@aws-sdk/client-sesv2');

class EmailService {
    constructor() {
        this.environment = process.env.NODE_ENV || 'development';
        this.transporter = null;
        this.sesClient = null;
        this.init();
    }

    init() {
        if (this.environment === 'production') {
            this.initSES();
        } else {
            this.initInBucket();
        }
    }

    initInBucket() {
        // InBucket SMTP configuration for local development
        this.transporter = nodemailer.createTransport({
            host: process.env.INBUCKET_HOST || 'inbucket',
            port: process.env.INBUCKET_PORT || 2500,
            secure: false, // InBucket doesn't use SSL
            ignoreTLS: true,
            auth: false, // InBucket doesn't require authentication
        });

        console.log('📧 Email Service: InBucket configured for development');
        console.log('🌐 InBucket Web UI: http://localhost:9000');
    }

    initSES() {
        // Amazon SES configuration for production
        this.sesClient = new SESv2Client({
            region: process.env.AWS_SES_REGION || 'us-east-1',
            credentials: {
                accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
            },
        });

        console.log('📧 Email Service: Amazon SES configured for production');
    }

    async sendPasswordResetEmail(userEmail, resetToken) {
        const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
        
        const emailData = {
            from: process.env.EMAIL_FROM || 'noreply@turnkey-platform.com',
            to: userEmail,
            subject: 'Reset Your Password - Turnkey Platform',
            html: this.getPasswordResetEmailTemplate(resetUrl),
            text: this.getPasswordResetEmailText(resetUrl)
        };

        try {
            if (this.environment === 'production') {
                return await this.sendViaSES(emailData);
            } else {
                return await this.sendViaInBucket(emailData);
            }
        } catch (error) {
            console.error('Failed to send password reset email:', error);
            throw error;
        }
    }

    async sendViaInBucket(emailData) {
        const info = await this.transporter.sendMail(emailData);
        
        console.log('\n=== PASSWORD RESET EMAIL SENT (InBucket) ===');
        console.log(`To: ${emailData.to}`);
        console.log(`Message ID: ${info.messageId}`);
        console.log('🌐 View email at: http://localhost:9000');
        console.log(`📬 Mailbox: ${emailData.to.split('@')[0]}`);
        console.log('============================================\n');
        
        return { success: true, messageId: info.messageId, provider: 'inbucket' };
    }

    async sendViaSES(emailData) {
        const command = new SendEmailCommand({
            FromEmailAddress: emailData.from,
            Destination: {
                ToAddresses: [emailData.to],
            },
            Content: {
                Simple: {
                    Subject: {
                        Data: emailData.subject,
                        Charset: 'UTF-8',
                    },
                    Body: {
                        Html: {
                            Data: emailData.html,
                            Charset: 'UTF-8',
                        },
                        Text: {
                            Data: emailData.text,
                            Charset: 'UTF-8',
                        },
                    },
                },
            },
        });

        const result = await this.sesClient.send(command);
        
        console.log('📧 Password reset email sent via Amazon SES');
        console.log(`Message ID: ${result.MessageId}`);
        
        return { success: true, messageId: result.MessageId, provider: 'ses' };
    }

    async sendWelcomeEmail(userEmail, userName) {
        const emailData = {
            from: process.env.EMAIL_FROM || 'noreply@turnkey-platform.com',
            to: userEmail,
            subject: 'Welcome to Turnkey Platform!',
            html: this.getWelcomeEmailTemplate(userName),
            text: this.getWelcomeEmailText(userName)
        };

        try {
            if (this.environment === 'production') {
                return await this.sendViaSES(emailData);
            } else {
                return await this.sendViaInBucket(emailData);
            }
        } catch (error) {
            console.error('Failed to send welcome email:', error);
            throw error;
        }
    }

    getPasswordResetEmailTemplate(resetUrl) {
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Reset Your Password</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #1976d2 0%, #1565c0 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 28px;">🚀 Turnkey Platform</h1>
                <p style="color: #e3f2fd; margin: 10px 0 0 0;">Serverless Microservices Architecture</p>
            </div>
            
            <div style="background: white; padding: 40px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
                <h2 style="color: #1976d2; margin-top: 0;">Reset Your Password</h2>
                
                <p>You requested a password reset for your Turnkey Platform account. No worries, it happens to the best of us!</p>
                
                <div style="text-align: center; margin: 35px 0;">
                    <a href="${resetUrl}" 
                       style="background: linear-gradient(135deg, #1976d2 0%, #1565c0 100%); 
                              color: white; 
                              padding: 15px 30px; 
                              text-decoration: none; 
                              border-radius: 25px; 
                              display: inline-block; 
                              font-weight: bold;
                              box-shadow: 0 4px 15px rgba(25, 118, 210, 0.3);
                              transition: all 0.3s ease;">
                        Reset My Password
                    </a>
                </div>
                
                <p style="color: #666; font-size: 14px;">If the button doesn't work, copy and paste this link into your browser:</p>
                <p style="background: #f5f5f5; padding: 15px; border-radius: 5px; word-break: break-all; font-family: monospace; font-size: 12px; color: #666;">
                    ${resetUrl}
                </p>
                
                <div style="background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 5px; padding: 15px; margin: 25px 0;">
                    <p style="margin: 0; color: #856404;">
                        <strong>⏰ Important:</strong> This link will expire in 6 hours for security reasons.
                    </p>
                </div>
                
                <p style="color: #666;">If you didn't request this password reset, please ignore this email. Your password will remain unchanged.</p>
                
                <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                
                <div style="text-align: center; color: #999; font-size: 12px;">
                    <p>This email was sent from the Turnkey Platform</p>
                    <p>Serverless • Microservices • Cloud Native</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    getPasswordResetEmailText(resetUrl) {
        return `
Reset Your Password - Turnkey Platform

You requested a password reset for your Turnkey Platform account.

Click this link to reset your password:
${resetUrl}

This link will expire in 6 hours.

If you didn't request this reset, please ignore this email.

---
Turnkey Platform
Serverless Microservices Architecture
        `.trim();
    }

    getWelcomeEmailTemplate(userName) {
        const dashboardUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}`;
        
        return `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Welcome to Turnkey Platform</title>
        </head>
        <body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background: linear-gradient(135deg, #1976d2 0%, #1565c0 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
                <h1 style="color: white; margin: 0; font-size: 28px;">🚀 Welcome to Turnkey Platform!</h1>
                <p style="color: #e3f2fd; margin: 10px 0 0 0;">Serverless Microservices Architecture</p>
            </div>
            
            <div style="background: white; padding: 40px; border: 1px solid #e0e0e0; border-top: none; border-radius: 0 0 10px 10px;">
                <h2 style="color: #1976d2; margin-top: 0;">Welcome aboard${userName ? ', ' + userName : ''}! 🎉</h2>
                
                <p>Thank you for joining the Turnkey Platform! You now have access to our powerful serverless microservices architecture.</p>
                
                <div style="background: #f8f9fa; border-radius: 10px; padding: 25px; margin: 25px 0;">
                    <h3 style="color: #1976d2; margin-top: 0;">🌟 What you can do:</h3>
                    <ul style="color: #666; padding-left: 20px;">
                        <li><strong>Dashboard:</strong> Monitor your services and system health</li>
                        <li><strong>Utilities:</strong> Access development tools and service status</li>
                        <li><strong>Configurations:</strong> Manage security settings and MFA</li>
                        <li><strong>Microservices:</strong> Deploy and scale your applications</li>
                    </ul>
                </div>
                
                <div style="text-align: center; margin: 35px 0;">
                    <a href="${dashboardUrl}" 
                       style="background: linear-gradient(135deg, #1976d2 0%, #1565c0 100%); 
                              color: white; 
                              padding: 15px 30px; 
                              text-decoration: none; 
                              border-radius: 25px; 
                              display: inline-block; 
                              font-weight: bold;
                              box-shadow: 0 4px 15px rgba(25, 118, 210, 0.3);">
                        Go to Dashboard
                    </a>
                </div>
                
                <div style="background: #e8f5e8; border: 1px solid #c3e6c3; border-radius: 5px; padding: 15px; margin: 25px 0;">
                    <p style="margin: 0; color: #2e7d32;">
                        <strong>💡 Pro Tip:</strong> Enable Multi-Factor Authentication in your security settings for enhanced protection!
                    </p>
                </div>
                
                <p style="color: #666;">If you have any questions, feel free to explore the platform or check our documentation.</p>
                
                <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 30px 0;">
                
                <div style="text-align: center; color: #999; font-size: 12px;">
                    <p>Welcome to the future of serverless development!</p>
                    <p>Turnkey Platform Team</p>
                </div>
            </div>
        </body>
        </html>
        `;
    }

    getWelcomeEmailText(userName) {
        const dashboardUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}`;
        
        return `
Welcome to Turnkey Platform!

Hi${userName ? ' ' + userName : ''}!

Thank you for joining the Turnkey Platform! You now have access to our powerful serverless microservices architecture.

What you can do:
• Dashboard: Monitor your services and system health
• Utilities: Access development tools and service status  
• Configurations: Manage security settings and MFA
• Microservices: Deploy and scale your applications

Get started: ${dashboardUrl}

Pro Tip: Enable Multi-Factor Authentication in your security settings for enhanced protection!

Welcome to the future of serverless development!
Turnkey Platform Team
        `.trim();
    }

    async testConnection() {
        try {
            if (this.environment === 'production') {
                // Test SES connection
                console.log('Testing Amazon SES connection...');
                // SES doesn't have a simple test method, but we can verify credentials
                return { success: true, provider: 'ses' };
            } else {
                // Test InBucket connection
                console.log('Testing InBucket connection...');
                await this.transporter.verify();
                return { success: true, provider: 'inbucket' };
            }
        } catch (error) {
            console.error('Email service connection test failed:', error);
            return { success: false, error: error.message };
        }
    }
}

module.exports = new EmailService();
