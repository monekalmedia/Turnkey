const { PricingClient, GetProductsCommand } = require('@aws-sdk/client-pricing');
const { CloudWatchClient, GetMetricStatisticsCommand } = require('@aws-sdk/client-cloudwatch');

class CostCalculator {
  constructor() {
    // Only initialize AWS clients if credentials are available
    this.isDevelopment = process.env.NODE_ENV === 'development';
    
    if (!this.isDevelopment && process.env.AWS_ACCESS_KEY_ID) {
      this.pricingClient = new PricingClient({ region: 'us-east-1' }); // Pricing API only available in us-east-1
      this.cloudWatchClient = new CloudWatchClient({ region: process.env.AWS_REGION || 'us-west-2' });
    } else {
      console.log('🔧 Running in development mode - using mock AWS pricing data');
      this.pricingClient = null;
      this.cloudWatchClient = null;
    }
    
    // AWS service pricing (cached for performance)
    this.pricingCache = new Map();
    this.cacheExpiry = 24 * 60 * 60 * 1000; // 24 hours
  }

  async getCurrentCosts() {
    const services = await this.calculateAllServiceCosts();
    const totalMonthlyCost = services.reduce((sum, service) => sum + service.monthlyCost, 0);
    
    return {
      totalMonthlyCost: Math.round(totalMonthlyCost * 100) / 100,
      totalDailyCost: Math.round((totalMonthlyCost / 30) * 100) / 100,
      services,
      lastUpdated: new Date().toISOString()
    };
  }

  async getCostBreakdown() {
    const services = await this.calculateAllServiceCosts();
    const total = services.reduce((sum, service) => sum + service.monthlyCost, 0);
    
    return {
      breakdown: services.map(service => ({
        ...service,
        percentage: Math.round((service.monthlyCost / total) * 100)
      })),
      categories: {
        compute: services.filter(s => ['EKS', 'Lambda', 'EC2'].includes(s.service))
          .reduce((sum, s) => sum + s.monthlyCost, 0),
        storage: services.filter(s => ['RDS', 'S3', 'ElastiCache'].includes(s.service))
          .reduce((sum, s) => sum + s.monthlyCost, 0),
        networking: services.filter(s => ['API Gateway', 'CloudFront', 'VPC'].includes(s.service))
          .reduce((sum, s) => sum + s.monthlyCost, 0)
      }
    };
  }

  async getProjections(period) {
    const currentCosts = await this.getCurrentCosts();
    const growthRate = await this.calculateGrowthRate();
    
    const days = period === '30d' ? 30 : period === '90d' ? 90 : 365;
    const projectedCost = currentCosts.totalMonthlyCost * (days / 30) * (1 + growthRate);
    
    return {
      period,
      currentMonthlyCost: currentCosts.totalMonthlyCost,
      projectedCost: Math.round(projectedCost * 100) / 100,
      growthRate: Math.round(growthRate * 100),
      breakdown: currentCosts.services.map(service => ({
        service: service.service,
        currentCost: service.monthlyCost,
        projectedCost: Math.round(service.monthlyCost * (days / 30) * (1 + growthRate) * 100) / 100
      }))
    };
  }

  async calculateAllServiceCosts() {
    const services = [];
    
    // EKS Cluster
    services.push(await this.calculateEKSCosts());
    
    // Lambda Functions
    services.push(await this.calculateLambdaCosts());
    
    // RDS PostgreSQL
    services.push(await this.calculateRDSCosts());
    
    // ElastiCache Redis
    services.push(await this.calculateElastiCacheCosts());
    
    // S3 Storage
    services.push(await this.calculateS3Costs());
    
    // API Gateway
    services.push(await this.calculateAPIGatewayCosts());
    
    // DynamoDB
    services.push(await this.calculateDynamoDBCosts());
    
    // SQS
    services.push(await this.calculateSQSCosts());
    
    return services;
  }

  async calculateEKSCosts() {
    // EKS Control Plane: $0.10 per hour
    const controlPlaneCost = 0.10 * 24 * 30; // $72/month
    
    // Worker Nodes (t3.medium): $0.0416 per hour * 2 nodes
    const workerNodesCost = 0.0416 * 24 * 30 * 2; // ~$60/month
    
    return {
      service: 'EKS',
      description: 'Kubernetes cluster with 2 t3.medium nodes',
      monthlyCost: controlPlaneCost + workerNodesCost,
      breakdown: {
        controlPlane: controlPlaneCost,
        workerNodes: workerNodesCost
      },
      usage: {
        nodes: 2,
        instanceType: 't3.medium',
        hoursPerMonth: 24 * 30
      }
    };
  }

  async calculateLambdaCosts() {
    // Estimate: 1M requests/month, 512MB memory, 3s average duration
    const requests = 1000000;
    const memoryMB = 512;
    const avgDurationMs = 3000;
    
    // Request charges: $0.20 per 1M requests
    const requestCost = (requests / 1000000) * 0.20;
    
    // Duration charges: $0.0000166667 per GB-second
    const gbSeconds = (memoryMB / 1024) * (avgDurationMs / 1000) * requests;
    const durationCost = gbSeconds * 0.0000166667;
    
    return {
      service: 'Lambda',
      description: 'Serverless functions',
      monthlyCost: requestCost + durationCost,
      breakdown: {
        requests: requestCost,
        duration: durationCost
      },
      usage: {
        requests,
        memoryMB,
        avgDurationMs,
        gbSeconds
      }
    };
  }

  async calculateRDSCosts() {
    // db.t3.micro: $0.017 per hour
    const instanceCost = 0.017 * 24 * 30;
    
    // Storage: 20GB GP2 at $0.115 per GB-month
    const storageCost = 20 * 0.115;
    
    return {
      service: 'RDS',
      description: 'PostgreSQL db.t3.micro with 20GB storage',
      monthlyCost: instanceCost + storageCost,
      breakdown: {
        instance: instanceCost,
        storage: storageCost
      },
      usage: {
        instanceType: 'db.t3.micro',
        storageGB: 20,
        hoursPerMonth: 24 * 30
      }
    };
  }

  async calculateElastiCacheCosts() {
    // cache.t3.micro: $0.017 per hour * 2 nodes
    const instanceCost = 0.017 * 24 * 30 * 2;
    
    return {
      service: 'ElastiCache',
      description: 'Redis cluster with 2 cache.t3.micro nodes',
      monthlyCost: instanceCost,
      breakdown: {
        instances: instanceCost
      },
      usage: {
        nodes: 2,
        instanceType: 'cache.t3.micro',
        hoursPerMonth: 24 * 30
      }
    };
  }

  async calculateS3Costs() {
    // Estimate: 10GB storage, 100K requests/month
    const storageGB = 10;
    const requests = 100000;
    
    // Standard storage: $0.023 per GB-month
    const storageCost = storageGB * 0.023;
    
    // PUT/POST requests: $0.0005 per 1K requests
    const requestCost = (requests / 1000) * 0.0005;
    
    return {
      service: 'S3',
      description: 'Object storage for frontend and data',
      monthlyCost: storageCost + requestCost,
      breakdown: {
        storage: storageCost,
        requests: requestCost
      },
      usage: {
        storageGB,
        requests
      }
    };
  }

  async calculateAPIGatewayCosts() {
    // Estimate: 1M API calls/month
    const requests = 1000000;
    
    // REST API: $3.50 per million API calls
    const apiCost = (requests / 1000000) * 3.50;
    
    return {
      service: 'API Gateway',
      description: 'REST API gateway',
      monthlyCost: apiCost,
      breakdown: {
        requests: apiCost
      },
      usage: {
        requests
      }
    };
  }

  async calculateDynamoDBCosts() {
    // Estimate: Pay-per-request, 1M read/write requests
    const readRequests = 500000;
    const writeRequests = 500000;
    
    // On-demand pricing: $0.25 per million read requests, $1.25 per million write requests
    const readCost = (readRequests / 1000000) * 0.25;
    const writeCost = (writeRequests / 1000000) * 1.25;
    
    return {
      service: 'DynamoDB',
      description: 'NoSQL database with on-demand billing',
      monthlyCost: readCost + writeCost,
      breakdown: {
        reads: readCost,
        writes: writeCost
      },
      usage: {
        readRequests,
        writeRequests
      }
    };
  }

  async calculateSQSCosts() {
    // Estimate: 1M messages/month
    const messages = 1000000;
    
    // Standard queue: $0.40 per million requests
    const messageCost = (messages / 1000000) * 0.40;
    
    return {
      service: 'SQS',
      description: 'Message queuing service',
      monthlyCost: messageCost,
      breakdown: {
        messages: messageCost
      },
      usage: {
        messages
      }
    };
  }

  async calculateGrowthRate() {
    // Simplified growth rate calculation based on historical usage
    // In a real implementation, this would analyze CloudWatch metrics
    return 0.05; // 5% monthly growth
  }

  async getOptimizationRecommendations() {
    const costs = await this.getCurrentCosts();
    const recommendations = [];

    // Analyze each service for optimization opportunities
    costs.services.forEach(service => {
      switch (service.service) {
        case 'EKS':
          if (service.monthlyCost > 100) {
            recommendations.push({
              service: 'EKS',
              type: 'rightsizing',
              description: 'Consider using Spot instances for non-critical workloads',
              potentialSavings: service.monthlyCost * 0.6,
              priority: 'high'
            });
          }
          break;
        
        case 'RDS':
          recommendations.push({
            service: 'RDS',
            type: 'reserved_instances',
            description: 'Purchase Reserved Instances for 1-year term',
            potentialSavings: service.monthlyCost * 0.3,
            priority: 'medium'
          });
          break;
        
        case 'Lambda':
          if (service.usage.avgDurationMs > 5000) {
            recommendations.push({
              service: 'Lambda',
              type: 'optimization',
              description: 'Optimize function performance to reduce duration',
              potentialSavings: service.monthlyCost * 0.2,
              priority: 'medium'
            });
          }
          break;
      }
    });

    return {
      recommendations,
      totalPotentialSavings: recommendations.reduce((sum, rec) => sum + rec.potentialSavings, 0)
    };
  }
}

module.exports = CostCalculator;
