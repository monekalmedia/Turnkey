# Turnkey Serverless Microservices Platform

A production-ready, cloud-native platform combining serverless functions, containerized microservices, and modern web technologies. Built with infrastructure-as-code principles for rapid deployment and scalability.

## 🏗️ Architecture

### Hybrid Serverless-Microservices Design
- **Serverless Functions**: Auto-scaling business logic (AWS Lambda/Cloud Functions)
- **Containerized Services**: Stateful services on Kubernetes (EKS/GKE)
- **Static Frontend**: CDN-distributed React SPA
- **Infrastructure**: Terraform-managed, multi-environment ready

### Technology Stack
- **Frontend**: React, TypeScript, Material-UI
- **Backend**: Node.js, Express, PostgreSQL, Redis
- **Infrastructure**: Terraform, Kubernetes, Docker
- **Cloud**: AWS (EKS, Lambda, RDS, S3, CloudFront)
- **Monitoring**: Prometheus, Grafana, ELK Stack

## 🚀 Quick Start

### Prerequisites
- Docker & Docker Compose
- Node.js 18+
- Terraform >= 1.0
- kubectl
- AWS CLI configured

### Local Development
```bash
# Clone and setup
git clone <repository-url>
cd turnkey-platform

# Start all services
docker-compose up -d

# Access applications
Frontend: http://localhost:3000
API Gateway: http://localhost:4000
Auth Service: http://localhost:4001

# Database Management UIs
pgAdmin (PostgreSQL): http://localhost:5050
RedisInsight (Redis): http://localhost:5540

# Email Testing (Development)
InBucket Web UI: http://localhost:9000
```

### Production Deployment
```bash
# Deploy to AWS (dev environment)
./scripts/deploy.sh dev us-west-2

# Deploy to production
./scripts/deploy.sh production us-west-2
```

## 📁 Project Structure

```
├── terraform/              # Infrastructure as Code
│   ├── modules/            # Reusable Terraform modules
│   └── environments/       # Environment-specific configs
├── kubernetes/             # K8s manifests
├── services/               # Microservices
│   ├── auth-service/       # JWT authentication
│   ├── user-service/       # User management
│   └── notification-service/ # Email/SMS notifications
├── functions/              # Serverless functions
├── frontend/               # React SPA
├── scripts/                # Automation scripts
└── docker-compose.yml      # Local development
```

## 🔧 Configuration

### Environment Variables
Create `.env` files for each service:
```bash
# services/auth-service/.env
NODE_ENV=development
DATABASE_URL=postgresql://...
JWT_SECRET=your-secret-key
REDIS_URL=redis://...
```

### Terraform Variables
```hcl
# terraform/terraform.tfvars
environment = "dev"
region = "us-west-2"
project_name = "turnkey-platform"
```

## 🏃‍♂️ Development Workflow

### Running Services Locally
```bash
# Start infrastructure services
docker-compose up postgres redis localstack -d

# Start individual services
cd services/auth-service && npm run dev
cd services/user-service && npm run dev
cd frontend && npm start
```

### Building Images
```bash
# Build all services
docker-compose build

# Build specific service
docker build -t auth-service ./services/auth-service
```

### Testing
```bash
# Run unit tests
npm test

# Run integration tests
npm run test:integration

# Run e2e tests
npm run test:e2e
```

## 🚢 Deployment

### Infrastructure Deployment
```bash
cd terraform
terraform init
terraform workspace new dev
terraform plan -var="environment=dev"
terraform apply
```

### Application Deployment
```bash
# Build and push images
./scripts/build-images.sh

# Deploy to Kubernetes
kubectl apply -f kubernetes/
```

### Serverless Functions
```bash
# Deploy functions
cd functions/api-gateway
zip -r function.zip .
aws lambda update-function-code --function-name api-gateway --zip-file fileb://function.zip
```

## 📊 Monitoring & Observability

### Health Checks
- All services expose `/health` and `/ready` endpoints
- Kubernetes liveness and readiness probes configured
- Application metrics exported to Prometheus

### Logging
- Structured JSON logging
- Centralized log aggregation with ELK Stack
- Request tracing with correlation IDs

### Metrics
- Custom business metrics
- Infrastructure monitoring
- Real-time dashboards in Grafana

## 🔒 Security

### Authentication & Authorization
- JWT-based authentication
- Role-based access control (RBAC)
- API rate limiting and throttling

### Infrastructure Security
- VPC with private subnets
- Security groups and NACLs
- Secrets management with AWS Secrets Manager
- Container image scanning

## 🌍 Multi-Environment Support

### Environments
- **Development**: Local Docker Compose
- **Staging**: Reduced-scale cloud deployment
- **Production**: Full-scale, highly available

### Configuration Management
- Environment-specific Terraform workspaces
- Kubernetes namespaces for isolation
- ConfigMaps and Secrets for configuration

## 📈 Scaling

### Horizontal Scaling
- Kubernetes HPA for microservices
- Auto-scaling Lambda functions
- CDN for static assets

### Performance Optimization
- Redis caching layer
- Database connection pooling
- Image optimization and lazy loading

## 🔄 CI/CD Pipeline

### GitHub Actions Workflow
```yaml
# .github/workflows/deploy.yml
- Build and test
- Security scanning
- Deploy to staging
- Run integration tests
- Deploy to production
```

### Deployment Strategies
- Blue-green deployments
- Canary releases
- Rollback capabilities

## 📧 Email System

### Local Development
- **InBucket**: Local email testing with web interface
- **No external dependencies**: All emails captured locally
- **Web UI**: View all sent emails at http://localhost:9000

### Production
- **Amazon SES**: Enterprise-grade email delivery
- **Professional templates**: HTML emails with responsive design
- **Automatic failover**: Graceful handling of email failures

### Email Types
- **Welcome emails**: Sent on user registration
- **Password reset**: Secure password recovery with expiring links
- **Notifications**: System alerts and updates

### Features
- 🎨 **Professional HTML templates** with brand styling
- 📱 **Mobile-responsive** design
- 🔒 **Security-focused** with expiring links
- 📊 **Delivery tracking** and monitoring
- 🌍 **Multi-region** SES support

See `docs/production-email-setup.md` for detailed production configuration.

## 🛠️ Troubleshooting

### Common Issues
```bash
# Check service logs
kubectl logs -f deployment/auth-service -n turnkey-platform

# Debug networking
kubectl exec -it pod-name -- nslookup service-name

# Check Terraform state
terraform show
```

### Performance Debugging
- Application Performance Monitoring (APM)
- Database query analysis
- Memory and CPU profiling

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details

## 📞 Support

- Documentation: [Wiki](./docs/)
- Issues: [GitHub Issues](./issues)
- Discussions: [GitHub Discussions](./discussions)
