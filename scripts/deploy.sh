#!/bin/bash

# Turnkey Platform Deployment Script
# This script deploys the entire platform infrastructure and applications

set -e

# Configuration
ENVIRONMENT=${1:-dev}
REGION=${2:-us-west-2}
PROJECT_NAME="turnkey-platform"

echo "🚀 Deploying Turnkey Platform to $ENVIRONMENT environment in $REGION"

# Check required tools
check_dependencies() {
    echo "📋 Checking dependencies..."
    
    command -v terraform >/dev/null 2>&1 || { echo "❌ Terraform is required but not installed. Aborting." >&2; exit 1; }
    command -v kubectl >/dev/null 2>&1 || { echo "❌ kubectl is required but not installed. Aborting." >&2; exit 1; }
    command -v docker >/dev/null 2>&1 || { echo "❌ Docker is required but not installed. Aborting." >&2; exit 1; }
    command -v aws >/dev/null 2>&1 || { echo "❌ AWS CLI is required but not installed. Aborting." >&2; exit 1; }
    
    echo "✅ All dependencies are installed"
}

# Deploy infrastructure with Terraform
deploy_infrastructure() {
    echo "🏗️  Deploying infrastructure with Terraform..."
    
    cd terraform
    
    # Initialize Terraform
    terraform init
    
    # Select or create workspace
    terraform workspace select $ENVIRONMENT 2>/dev/null || terraform workspace new $ENVIRONMENT
    
    # Plan deployment
    terraform plan \
        -var="environment=$ENVIRONMENT" \
        -var="region=$REGION" \
        -var="project_name=$PROJECT_NAME" \
        -out=tfplan
    
    # Apply infrastructure
    terraform apply tfplan
    
    # Get outputs
    CLUSTER_NAME=$(terraform output -raw cluster_name)
    API_GATEWAY_URL=$(terraform output -raw api_gateway_url)
    
    echo "✅ Infrastructure deployed successfully"
    echo "📝 Cluster: $CLUSTER_NAME"
    echo "📝 API Gateway: $API_GATEWAY_URL"
    
    cd ..
}

# Configure kubectl
configure_kubectl() {
    echo "⚙️  Configuring kubectl..."
    
    aws eks update-kubeconfig \
        --region $REGION \
        --name $CLUSTER_NAME
    
    echo "✅ kubectl configured"
}

# Build and push Docker images
build_images() {
    echo "🐳 Building and pushing Docker images..."
    
    # Get ECR registry URL
    ECR_REGISTRY=$(aws sts get-caller-identity --query Account --output text).dkr.ecr.$REGION.amazonaws.com
    
    # Login to ECR
    aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $ECR_REGISTRY
    
    # Build and push images
    services=("auth-service" "user-service" "notification-service")
    
    for service in "${services[@]}"; do
        echo "Building $service..."
        
        # Create ECR repository if it doesn't exist
        aws ecr describe-repositories --repository-names $PROJECT_NAME/$service --region $REGION 2>/dev/null || \
            aws ecr create-repository --repository-name $PROJECT_NAME/$service --region $REGION
        
        # Build and push
        docker build -t $ECR_REGISTRY/$PROJECT_NAME/$service:latest ./services/$service
        docker push $ECR_REGISTRY/$PROJECT_NAME/$service:latest
    done
    
    # Build frontend
    echo "Building frontend..."
    aws ecr describe-repositories --repository-names $PROJECT_NAME/frontend --region $REGION 2>/dev/null || \
        aws ecr create-repository --repository-name $PROJECT_NAME/frontend --region $REGION
    
    docker build -t $ECR_REGISTRY/$PROJECT_NAME/frontend:latest ./frontend
    docker push $ECR_REGISTRY/$PROJECT_NAME/frontend:latest
    
    echo "✅ All images built and pushed"
}

# Deploy to Kubernetes
deploy_kubernetes() {
    echo "☸️  Deploying to Kubernetes..."
    
    # Create namespace
    kubectl create namespace turnkey-platform --dry-run=client -o yaml | kubectl apply -f -
    
    # Apply configurations
    kubectl apply -f kubernetes/namespaces/
    kubectl apply -f kubernetes/deployments/
    kubectl apply -f kubernetes/services/
    kubectl apply -f kubernetes/ingress/
    
    # Wait for deployments
    kubectl wait --for=condition=available --timeout=300s deployment --all -n turnkey-platform
    
    echo "✅ Kubernetes deployment complete"
}

# Deploy serverless functions
deploy_functions() {
    echo "⚡ Deploying serverless functions..."
    
    cd functions
    
    # Package and deploy each function
    for function_dir in */; do
        if [ -d "$function_dir" ]; then
            echo "Deploying function: $function_dir"
            cd "$function_dir"
            
            # Create deployment package
            zip -r function.zip . -x "*.git*" "node_modules/*" "tests/*"
            
            # Deploy to Lambda
            aws lambda update-function-code \
                --function-name "$PROJECT_NAME-$ENVIRONMENT-${function_dir%/}" \
                --zip-file fileb://function.zip \
                --region $REGION 2>/dev/null || \
            aws lambda create-function \
                --function-name "$PROJECT_NAME-$ENVIRONMENT-${function_dir%/}" \
                --runtime nodejs18.x \
                --role arn:aws:iam::$(aws sts get-caller-identity --query Account --output text):role/$PROJECT_NAME-$ENVIRONMENT-lambda-role \
                --handler index.handler \
                --zip-file fileb://function.zip \
                --region $REGION
            
            rm function.zip
            cd ..
        fi
    done
    
    cd ..
    echo "✅ Serverless functions deployed"
}

# Main deployment flow
main() {
    echo "🌟 Starting Turnkey Platform Deployment"
    echo "Environment: $ENVIRONMENT"
    echo "Region: $REGION"
    echo "Project: $PROJECT_NAME"
    echo ""
    
    check_dependencies
    deploy_infrastructure
    configure_kubectl
    build_images
    deploy_kubernetes
    deploy_functions
    
    echo ""
    echo "🎉 Deployment completed successfully!"
    echo ""
    echo "📋 Next steps:"
    echo "1. Configure your DNS to point to the load balancer"
    echo "2. Set up monitoring and logging"
    echo "3. Configure CI/CD pipelines"
    echo ""
    echo "🔗 Useful commands:"
    echo "kubectl get pods -n turnkey-platform"
    echo "kubectl logs -f deployment/auth-service -n turnkey-platform"
    echo "terraform output -state=terraform/terraform.tfstate"
}

# Run main function
main "$@"
