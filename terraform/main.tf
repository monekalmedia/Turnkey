# Main Terraform configuration for turnkey serverless microservices platform

terraform {
  required_version = ">= 1.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.20"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.10"
    }
  }
}

# Variables
variable "environment" {
  description = "Environment name (dev, staging, production)"
  type        = string
  default     = "dev"
}

variable "project_name" {
  description = "Name of the project"
  type        = string
  default     = "turnkey-platform"
}

variable "region" {
  description = "AWS region"
  type        = string
  default     = "us-west-2"
}

# Provider configuration
provider "aws" {
  region = var.region
  
  default_tags {
    tags = {
      Environment = var.environment
      Project     = var.project_name
      ManagedBy   = "terraform"
    }
  }
}

# Data sources
data "aws_availability_zones" "available" {
  state = "available"
}

# Networking module
module "networking" {
  source = "./modules/networking"
  
  environment     = var.environment
  project_name    = var.project_name
  vpc_cidr        = "10.0.0.0/16"
  azs             = slice(data.aws_availability_zones.available.names, 0, 3)
  private_subnets = ["10.0.1.0/24", "10.0.2.0/24", "10.0.3.0/24"]
  public_subnets  = ["10.0.101.0/24", "10.0.102.0/24", "10.0.103.0/24"]
}

# EKS Cluster module
module "eks_cluster" {
  source = "./modules/eks-cluster"
  
  environment          = var.environment
  project_name         = var.project_name
  vpc_id              = module.networking.vpc_id
  private_subnet_ids  = module.networking.private_subnet_ids
  public_subnet_ids   = module.networking.public_subnet_ids
  
  cluster_version     = "1.28"
  node_groups = {
    main = {
      desired_capacity = 2
      max_capacity     = 10
      min_capacity     = 1
      instance_types   = ["t3.medium"]
    }
  }
}

# Serverless module
module "serverless" {
  source = "./modules/serverless"
  
  environment  = var.environment
  project_name = var.project_name
  vpc_id       = module.networking.vpc_id
  subnet_ids   = module.networking.private_subnet_ids
}

# Storage module
module "storage" {
  source = "./modules/storage"
  
  environment     = var.environment
  project_name    = var.project_name
  vpc_id         = module.networking.vpc_id
  subnet_ids     = module.networking.private_subnet_ids
  
  # Database configuration
  db_engine_version = "15.4"
  db_instance_class = "db.t3.micro"
}

# Outputs
output "cluster_endpoint" {
  description = "EKS cluster endpoint"
  value       = module.eks_cluster.cluster_endpoint
}

output "cluster_name" {
  description = "EKS cluster name"
  value       = module.eks_cluster.cluster_name
}

output "api_gateway_url" {
  description = "API Gateway URL"
  value       = module.serverless.api_gateway_url
}

output "frontend_bucket" {
  description = "S3 bucket for frontend assets"
  value       = module.storage.frontend_bucket_name
}
