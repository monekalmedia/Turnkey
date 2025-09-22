const AWS = require('aws-sdk');
const dynamodb = new AWS.DynamoDB.DocumentClient();

exports.handler = async (event) => {
    try {
        // Parse incoming event (from API Gateway or SQS)
        const body = JSON.parse(event.body || '{}');
        const { userId, eventType, productId, sessionId, deviceType } = body;
        
        const timestamp = Date.now();
        const date = new Date(timestamp).toISOString().split('T')[0];
        
        // Prepare DynamoDB item
        const item = {
            pk: `USER#${userId}`,
            sk: `EVENT#${date}#${timestamp}`,
            gsi1pk: `EVENT_TYPE#${eventType.toUpperCase()}`,
            gsi1sk: date,
            userId,
            eventType,
            productId,
            timestamp,
            sessionId,
            deviceType,
            ttl: Math.floor(timestamp / 1000) + (90 * 24 * 60 * 60) // 90 days TTL
        };
        
        // Write to DynamoDB (single-digit millisecond latency)
        await dynamodb.put({
            TableName: process.env.DYNAMODB_TABLE_NAME,
            Item: item
        }).promise();
        
        // Optional: Send to SQS for further processing
        const sqs = new AWS.SQS();
        await sqs.sendMessage({
            QueueUrl: process.env.SQS_QUEUE_URL,
            MessageBody: JSON.stringify({
                action: 'process_analytics',
                data: item
            })
        }).promise();
        
        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify({
                message: 'Event tracked successfully',
                eventId: `${item.pk}#${item.sk}`
            })
        };
        
    } catch (error) {
        console.error('Analytics tracking error:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Failed to track event'
            })
        };
    }
};
