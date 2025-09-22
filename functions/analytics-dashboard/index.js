const AWS = require('aws-sdk');
const dynamodb = new AWS.DynamoDB.DocumentClient();

exports.handler = async (event) => {
    try {
        const { queryType, userId, startDate, endDate } = JSON.parse(event.body || '{}');
        
        let queryParams;
        
        switch (queryType) {
            case 'user_activity':
                // Query user's recent activity
                queryParams = {
                    TableName: process.env.DYNAMODB_TABLE_NAME,
                    KeyConditionExpression: 'pk = :pk AND sk BETWEEN :startSk AND :endSk',
                    ExpressionAttributeValues: {
                        ':pk': `USER#${userId}`,
                        ':startSk': `EVENT#${startDate}`,
                        ':endSk': `EVENT#${endDate}#999999999999`
                    },
                    ScanIndexForward: false, // Most recent first
                    Limit: 100
                };
                break;
                
            case 'event_summary':
                // Query events by type using GSI
                queryParams = {
                    TableName: process.env.DYNAMODB_TABLE_NAME,
                    IndexName: 'GSI1',
                    KeyConditionExpression: 'gsi1pk = :eventType AND gsi1sk BETWEEN :startDate AND :endDate',
                    ExpressionAttributeValues: {
                        ':eventType': 'EVENT_TYPE#VIEW',
                        ':startDate': startDate,
                        ':endDate': endDate
                    }
                };
                break;
                
            case 'daily_metrics':
                // Aggregate daily metrics
                queryParams = {
                    TableName: process.env.DYNAMODB_TABLE_NAME,
                    IndexName: 'GSI1',
                    KeyConditionExpression: 'gsi1sk = :date',
                    ExpressionAttributeValues: {
                        ':date': startDate
                    }
                };
                break;
        }
        
        // Execute query
        const result = await dynamodb.query(queryParams).promise();
        
        // Process and aggregate results
        const processedData = processAnalyticsData(result.Items, queryType);
        
        return {
            statusCode: 200,
            headers: {
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*'
            },
            body: JSON.stringify({
                data: processedData,
                count: result.Items.length,
                scannedCount: result.ScannedCount
            })
        };
        
    } catch (error) {
        console.error('Dashboard query error:', error);
        return {
            statusCode: 500,
            body: JSON.stringify({
                error: 'Failed to fetch analytics data'
            })
        };
    }
};

function processAnalyticsData(items, queryType) {
    switch (queryType) {
        case 'user_activity':
            return items.map(item => ({
                timestamp: item.timestamp,
                eventType: item.eventType,
                productId: item.productId,
                deviceType: item.deviceType
            }));
            
        case 'event_summary':
            // Group by event type
            const summary = {};
            items.forEach(item => {
                summary[item.eventType] = (summary[item.eventType] || 0) + 1;
            });
            return summary;
            
        case 'daily_metrics':
            // Calculate daily totals
            return {
                totalEvents: items.length,
                uniqueUsers: new Set(items.map(i => i.userId)).size,
                topEvents: getTopEvents(items),
                hourlyBreakdown: getHourlyBreakdown(items)
            };
            
        default:
            return items;
    }
}

function getTopEvents(items) {
    const eventCounts = {};
    items.forEach(item => {
        eventCounts[item.eventType] = (eventCounts[item.eventType] || 0) + 1;
    });
    return Object.entries(eventCounts)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 10);
}

function getHourlyBreakdown(items) {
    const hourlyData = {};
    items.forEach(item => {
        const hour = new Date(item.timestamp).getHours();
        hourlyData[hour] = (hourlyData[hour] || 0) + 1;
    });
    return hourlyData;
}
