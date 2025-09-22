# Production Email Setup with Amazon SES

## Overview
The application is configured to use **InBucket** for local development and **Amazon SES** for production email delivery.

## Local Development (InBucket)
- **Web Interface**: http://localhost:9000
- **SMTP Port**: 2500
- **No Authentication Required**
- **All emails are captured locally**

## Production Setup (Amazon SES)

### 1. AWS SES Configuration

#### Step 1: Set up Amazon SES
```bash
# Install AWS CLI if not already installed
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

# Configure AWS CLI
aws configure
```

#### Step 2: Verify Domain/Email in SES
```bash
# Verify your domain
aws sesv2 put-email-identity --email-identity your-domain.com

# Verify specific email address (for sandbox mode)
aws sesv2 put-email-identity --email-identity noreply@your-domain.com
```

#### Step 3: Create IAM User for SES
```bash
# Create IAM policy for SES
aws iam create-policy --policy-name TurnkeySESPolicy --policy-document '{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "ses:SendEmail",
        "ses:SendRawEmail"
      ],
      "Resource": "*"
    }
  ]
}'

# Create IAM user
aws iam create-user --user-name turnkey-ses-user

# Attach policy to user
aws iam attach-user-policy --user-name turnkey-ses-user --policy-arn arn:aws:iam::YOUR_ACCOUNT_ID:policy/TurnkeySESPolicy

# Create access keys
aws iam create-access-key --user-name turnkey-ses-user
```

### 2. Environment Variables for Production

#### Docker Compose (Production)
```yaml
services:
  auth-service:
    environment:
      - NODE_ENV=production
      - AWS_SES_REGION=us-east-1
      - AWS_ACCESS_KEY_ID=your-access-key-id
      - AWS_SECRET_ACCESS_KEY=your-secret-access-key
      - EMAIL_FROM=noreply@your-domain.com
      - FRONTEND_URL=https://your-domain.com
```

#### Kubernetes Secrets
```yaml
apiVersion: v1
kind: Secret
metadata:
  name: email-config
type: Opaque
stringData:
  AWS_ACCESS_KEY_ID: "your-access-key-id"
  AWS_SECRET_ACCESS_KEY: "your-secret-access-key"
  EMAIL_FROM: "noreply@your-domain.com"
  FRONTEND_URL: "https://your-domain.com"
```

### 3. SES Regions and Limits

#### Available Regions
- **US East (N. Virginia)**: us-east-1
- **US West (Oregon)**: us-west-2
- **EU (Ireland)**: eu-west-1
- **Asia Pacific (Sydney)**: ap-southeast-2

#### Default Limits (Sandbox Mode)
- **Daily sending quota**: 200 emails
- **Sending rate**: 1 email per second
- **Can only send to verified addresses**

#### Production Limits (After approval)
- **Daily sending quota**: 50,000+ emails
- **Sending rate**: 14+ emails per second
- **Can send to any address**

### 4. Moving Out of Sandbox

1. **Request Production Access**:
   - Go to AWS SES Console
   - Click "Request a sending limit increase"
   - Provide use case description
   - Wait for AWS approval (1-2 business days)

2. **Domain Authentication**:
   - Set up SPF record: `"v=spf1 include:amazonses.com ~all"`
   - Set up DKIM records (provided by AWS)
   - Set up DMARC record: `"v=DMARC1; p=quarantine; rua=mailto:dmarc@your-domain.com"`

### 5. Cost Estimation

#### SES Pricing (as of 2024)
- **First 62,000 emails per month**: $0.10 per 1,000 emails
- **Additional emails**: $0.10 per 1,000 emails
- **Data transfer**: $0.12 per GB

#### Example Monthly Costs
- **10,000 emails/month**: ~$1.00
- **100,000 emails/month**: ~$10.00
- **1,000,000 emails/month**: ~$100.00

### 6. Monitoring and Analytics

#### CloudWatch Metrics
- Bounce rate
- Complaint rate
- Delivery rate
- Send rate

#### SES Reputation Dashboard
- Monitor sending reputation
- Track bounce/complaint rates
- View suppression list

### 7. Testing Production Setup

```bash
# Test SES configuration
curl -X POST https://your-api-domain.com/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email": "test@your-domain.com"}'

# Check CloudWatch logs for delivery status
aws logs describe-log-groups --log-group-name-prefix "/aws/ses/"
```

## Email Templates

The application includes professionally designed HTML email templates:

### Welcome Email Features
- Responsive design
- Brand colors and gradients
- Call-to-action buttons
- Feature highlights
- Mobile-friendly layout

### Password Reset Features
- Security-focused design
- Clear instructions
- Expiration warnings
- Backup text format
- Professional branding

## Troubleshooting

### Common Issues

1. **"Email address not verified" error**
   - Verify sender email in SES console
   - Check if still in sandbox mode

2. **"Access denied" error**
   - Verify IAM permissions
   - Check AWS credentials

3. **High bounce rate**
   - Clean email list
   - Implement double opt-in
   - Monitor suppression list

4. **Emails going to spam**
   - Set up SPF, DKIM, DMARC
   - Monitor reputation metrics
   - Avoid spam trigger words

### Logs and Debugging

```bash
# Check auth service logs
docker-compose logs auth-service | grep -i email

# Check SES sending statistics
aws sesv2 get-account-sending-enabled
aws sesv2 get-sending-quota

# View bounce/complaint notifications
aws sesv2 list-suppressed-destinations
```
