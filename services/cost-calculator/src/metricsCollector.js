const { CloudWatchClient, GetMetricStatisticsCommand } = require('@aws-sdk/client-cloudwatch');
const cron = require('node-cron');
const redis = require('redis');

class MetricsCollector {
  constructor() {
    // Only initialize AWS clients if credentials are available
    this.isDevelopment = process.env.NODE_ENV === 'development';
    
    if (!this.isDevelopment && process.env.AWS_ACCESS_KEY_ID) {
      this.cloudWatchClient = new CloudWatchClient({ region: process.env.AWS_REGION || 'us-west-2' });
    } else {
      console.log('🔧 Running in development mode - using mock metrics data');
      this.cloudWatchClient = null;
    }
    
    this.redisClient = null;
    this.initRedis();
  }

  async initRedis() {
    if (process.env.REDIS_URL) {
      this.redisClient = redis.createClient({ url: process.env.REDIS_URL });
      await this.redisClient.connect();
    }
  }

  startCollection() {
    // Collect metrics every 15 minutes
    cron.schedule('*/15 * * * *', async () => {
      try {
        await this.collectAllMetrics();
        console.log('📊 Metrics collected successfully');
      } catch (error) {
        console.error('❌ Error collecting metrics:', error);
      }
    });

    // Initial collection
    this.collectAllMetrics();
  }

  async collectAllMetrics() {
    const metrics = {
      timestamp: new Date().toISOString(),
      eks: await this.collectEKSMetrics(),
      lambda: await this.collectLambdaMetrics(),
      rds: await this.collectRDSMetrics(),
      elasticache: await this.collectElastiCacheMetrics(),
      s3: await this.collectS3Metrics(),
      apiGateway: await this.collectAPIGatewayMetrics(),
      dynamodb: await this.collectDynamoDBMetrics(),
      sqs: await this.collectSQSMetrics()
    };

    // Store in Redis for quick access
    if (this.redisClient) {
      await this.redisClient.setEx('aws:metrics:latest', 3600, JSON.stringify(metrics));
    }

    return metrics;
  }

  async getUsageMetrics() {
    if (this.redisClient) {
      const cached = await this.redisClient.get('aws:metrics:latest');
      if (cached) {
        return JSON.parse(cached);
      }
    }

    // Fallback to fresh collection
    return await this.collectAllMetrics();
  }

  async collectEKSMetrics() {
    try {
      // EKS cluster metrics
      const cpuUtilization = await this.getCloudWatchMetric(
        'AWS/EKS',
        'cluster_cpu_utilization',
        'ClusterName',
        process.env.EKS_CLUSTER_NAME || 'turnkey-platform-dev-cluster'
      );

      const memoryUtilization = await this.getCloudWatchMetric(
        'AWS/EKS',
        'cluster_memory_utilization',
        'ClusterName',
        process.env.EKS_CLUSTER_NAME || 'turnkey-platform-dev-cluster'
      );

      return {
        cpuUtilization: cpuUtilization || 0,
        memoryUtilization: memoryUtilization || 0,
        nodeCount: 2, // From Terraform config
        status: 'active'
      };
    } catch (error) {
      console.error('Error collecting EKS metrics:', error);
      return { cpuUtilization: 0, memoryUtilization: 0, nodeCount: 2, status: 'unknown' };
    }
  }

  async collectLambdaMetrics() {
    try {
      const functionName = process.env.LAMBDA_FUNCTION_NAME || 'turnkey-platform-dev-api-gateway';
      
      const invocations = await this.getCloudWatchMetric(
        'AWS/Lambda',
        'Invocations',
        'FunctionName',
        functionName
      );

      const duration = await this.getCloudWatchMetric(
        'AWS/Lambda',
        'Duration',
        'FunctionName',
        functionName
      );

      const errors = await this.getCloudWatchMetric(
        'AWS/Lambda',
        'Errors',
        'FunctionName',
        functionName
      );

      return {
        invocations: invocations || 0,
        averageDuration: duration || 0,
        errors: errors || 0,
        errorRate: invocations > 0 ? (errors / invocations) * 100 : 0
      };
    } catch (error) {
      console.error('Error collecting Lambda metrics:', error);
      return { invocations: 0, averageDuration: 0, errors: 0, errorRate: 0 };
    }
  }

  async collectRDSMetrics() {
    try {
      const dbInstanceId = process.env.RDS_INSTANCE_ID || 'turnkey-platform-dev-db';
      
      const cpuUtilization = await this.getCloudWatchMetric(
        'AWS/RDS',
        'CPUUtilization',
        'DBInstanceIdentifier',
        dbInstanceId
      );

      const connections = await this.getCloudWatchMetric(
        'AWS/RDS',
        'DatabaseConnections',
        'DBInstanceIdentifier',
        dbInstanceId
      );

      const readIOPS = await this.getCloudWatchMetric(
        'AWS/RDS',
        'ReadIOPS',
        'DBInstanceIdentifier',
        dbInstanceId
      );

      const writeIOPS = await this.getCloudWatchMetric(
        'AWS/RDS',
        'WriteIOPS',
        'DBInstanceIdentifier',
        dbInstanceId
      );

      return {
        cpuUtilization: cpuUtilization || 0,
        connections: connections || 0,
        readIOPS: readIOPS || 0,
        writeIOPS: writeIOPS || 0,
        totalIOPS: (readIOPS || 0) + (writeIOPS || 0)
      };
    } catch (error) {
      console.error('Error collecting RDS metrics:', error);
      return { cpuUtilization: 0, connections: 0, readIOPS: 0, writeIOPS: 0, totalIOPS: 0 };
    }
  }

  async collectElastiCacheMetrics() {
    try {
      const clusterId = process.env.ELASTICACHE_CLUSTER_ID || 'turnkey-platform-dev-redis';
      
      const cpuUtilization = await this.getCloudWatchMetric(
        'AWS/ElastiCache',
        'CPUUtilization',
        'CacheClusterId',
        clusterId
      );

      const memoryUtilization = await this.getCloudWatchMetric(
        'AWS/ElastiCache',
        'DatabaseMemoryUsagePercentage',
        'CacheClusterId',
        clusterId
      );

      const cacheHits = await this.getCloudWatchMetric(
        'AWS/ElastiCache',
        'CacheHits',
        'CacheClusterId',
        clusterId
      );

      const cacheMisses = await this.getCloudWatchMetric(
        'AWS/ElastiCache',
        'CacheMisses',
        'CacheClusterId',
        clusterId
      );

      const hitRate = (cacheHits && cacheMisses) ? 
        (cacheHits / (cacheHits + cacheMisses)) * 100 : 0;

      return {
        cpuUtilization: cpuUtilization || 0,
        memoryUtilization: memoryUtilization || 0,
        cacheHits: cacheHits || 0,
        cacheMisses: cacheMisses || 0,
        hitRate
      };
    } catch (error) {
      console.error('Error collecting ElastiCache metrics:', error);
      return { cpuUtilization: 0, memoryUtilization: 0, cacheHits: 0, cacheMisses: 0, hitRate: 0 };
    }
  }

  async collectS3Metrics() {
    try {
      const bucketName = process.env.S3_BUCKET_NAME || 'turnkey-platform-dev-frontend';
      
      const numberOfObjects = await this.getCloudWatchMetric(
        'AWS/S3',
        'NumberOfObjects',
        'BucketName',
        bucketName,
        'StorageType',
        'AllStorageTypes'
      );

      const bucketSizeBytes = await this.getCloudWatchMetric(
        'AWS/S3',
        'BucketSizeBytes',
        'BucketName',
        bucketName,
        'StorageType',
        'StandardStorage'
      );

      return {
        numberOfObjects: numberOfObjects || 0,
        sizeGB: bucketSizeBytes ? (bucketSizeBytes / (1024 * 1024 * 1024)) : 0,
        requests: 0 // Would need additional setup to track requests
      };
    } catch (error) {
      console.error('Error collecting S3 metrics:', error);
      return { numberOfObjects: 0, sizeGB: 0, requests: 0 };
    }
  }

  async collectAPIGatewayMetrics() {
    try {
      const apiId = process.env.API_GATEWAY_ID || 'unknown';
      
      const count = await this.getCloudWatchMetric(
        'AWS/ApiGateway',
        'Count',
        'ApiName',
        'turnkey-platform-dev-api'
      );

      const latency = await this.getCloudWatchMetric(
        'AWS/ApiGateway',
        'Latency',
        'ApiName',
        'turnkey-platform-dev-api'
      );

      const errors = await this.getCloudWatchMetric(
        'AWS/ApiGateway',
        '4XXError',
        'ApiName',
        'turnkey-platform-dev-api'
      );

      return {
        requests: count || 0,
        averageLatency: latency || 0,
        errors: errors || 0,
        errorRate: count > 0 ? (errors / count) * 100 : 0
      };
    } catch (error) {
      console.error('Error collecting API Gateway metrics:', error);
      return { requests: 0, averageLatency: 0, errors: 0, errorRate: 0 };
    }
  }

  async collectDynamoDBMetrics() {
    try {
      const tableName = process.env.DYNAMODB_TABLE_NAME || 'turnkey-platform-dev-app-data';
      
      const consumedReadCapacity = await this.getCloudWatchMetric(
        'AWS/DynamoDB',
        'ConsumedReadCapacityUnits',
        'TableName',
        tableName
      );

      const consumedWriteCapacity = await this.getCloudWatchMetric(
        'AWS/DynamoDB',
        'ConsumedWriteCapacityUnits',
        'TableName',
        tableName
      );

      return {
        readCapacityUnits: consumedReadCapacity || 0,
        writeCapacityUnits: consumedWriteCapacity || 0,
        itemCount: 0 // Would need scan operation to get accurate count
      };
    } catch (error) {
      console.error('Error collecting DynamoDB metrics:', error);
      return { readCapacityUnits: 0, writeCapacityUnits: 0, itemCount: 0 };
    }
  }

  async collectSQSMetrics() {
    try {
      const queueName = process.env.SQS_QUEUE_NAME || 'turnkey-platform-dev-processing';
      
      const messagesVisible = await this.getCloudWatchMetric(
        'AWS/SQS',
        'ApproximateNumberOfVisibleMessages',
        'QueueName',
        queueName
      );

      const messagesSent = await this.getCloudWatchMetric(
        'AWS/SQS',
        'NumberOfMessagesSent',
        'QueueName',
        queueName
      );

      const messagesReceived = await this.getCloudWatchMetric(
        'AWS/SQS',
        'NumberOfMessagesReceived',
        'QueueName',
        queueName
      );

      return {
        visibleMessages: messagesVisible || 0,
        messagesSent: messagesSent || 0,
        messagesReceived: messagesReceived || 0
      };
    } catch (error) {
      console.error('Error collecting SQS metrics:', error);
      return { visibleMessages: 0, messagesSent: 0, messagesReceived: 0 };
    }
  }

  async getCloudWatchMetric(namespace, metricName, dimensionName, dimensionValue, dimensionName2 = null, dimensionValue2 = null) {
    // Return mock data in development mode
    if (this.isDevelopment || !this.cloudWatchClient) {
      return this.getMockMetricValue(namespace, metricName);
    }

    try {
      const dimensions = [{ Name: dimensionName, Value: dimensionValue }];
      if (dimensionName2 && dimensionValue2) {
        dimensions.push({ Name: dimensionName2, Value: dimensionValue2 });
      }

      const params = {
        Namespace: namespace,
        MetricName: metricName,
        Dimensions: dimensions,
        StartTime: new Date(Date.now() - 15 * 60 * 1000), // 15 minutes ago
        EndTime: new Date(),
        Period: 300, // 5 minutes
        Statistics: ['Average']
      };

      const command = new GetMetricStatisticsCommand(params);
      const response = await this.cloudWatchClient.send(command);
      
      if (response.Datapoints && response.Datapoints.length > 0) {
        // Return the most recent datapoint
        const sortedDatapoints = response.Datapoints.sort((a, b) => b.Timestamp - a.Timestamp);
        return sortedDatapoints[0].Average;
      }
      
      return null;
    } catch (error) {
      console.error(`Error getting CloudWatch metric ${metricName}:`, error);
      return null;
    }
  }

  getMockMetricValue(namespace, metricName) {
    // Return realistic mock values for development
    const mockValues = {
      'AWS/EKS': {
        'cluster_cpu_utilization': 25 + Math.random() * 30, // 25-55%
        'cluster_memory_utilization': 40 + Math.random() * 20, // 40-60%
      },
      'AWS/Lambda': {
        'Invocations': 1000 + Math.random() * 500, // 1000-1500
        'Duration': 2000 + Math.random() * 1000, // 2-3 seconds
        'Errors': Math.random() * 10, // 0-10 errors
      },
      'AWS/RDS': {
        'CPUUtilization': 15 + Math.random() * 20, // 15-35%
        'DatabaseConnections': 2 + Math.random() * 8, // 2-10 connections
        'ReadIOPS': 50 + Math.random() * 100, // 50-150 IOPS
        'WriteIOPS': 20 + Math.random() * 50, // 20-70 IOPS
      },
      'AWS/ElastiCache': {
        'CPUUtilization': 10 + Math.random() * 15, // 10-25%
        'DatabaseMemoryUsagePercentage': 30 + Math.random() * 20, // 30-50%
        'CacheHits': 800 + Math.random() * 200, // 800-1000
        'CacheMisses': Math.random() * 50, // 0-50
      },
      'AWS/S3': {
        'NumberOfObjects': 100 + Math.random() * 400, // 100-500 objects
        'BucketSizeBytes': (1024 * 1024 * 1024) + Math.random() * (5 * 1024 * 1024 * 1024), // 1-6 GB
      },
      'AWS/ApiGateway': {
        'Count': 5000 + Math.random() * 3000, // 5000-8000 requests
        'Latency': 100 + Math.random() * 200, // 100-300ms
        '4XXError': Math.random() * 20, // 0-20 errors
      },
      'AWS/DynamoDB': {
        'ConsumedReadCapacityUnits': 100 + Math.random() * 200, // 100-300 RCU
        'ConsumedWriteCapacityUnits': 50 + Math.random() * 100, // 50-150 WCU
      },
      'AWS/SQS': {
        'ApproximateNumberOfVisibleMessages': Math.random() * 10, // 0-10 messages
        'NumberOfMessagesSent': 200 + Math.random() * 300, // 200-500 messages
        'NumberOfMessagesReceived': 180 + Math.random() * 280, // 180-460 messages
      }
    };

    return mockValues[namespace]?.[metricName] || Math.random() * 100;
  }
}

module.exports = MetricsCollector;
