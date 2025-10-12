const { SecretsManagerClient, GetSecretValueCommand, CreateSecretCommand, UpdateSecretCommand, DeleteSecretCommand } = require('@aws-sdk/client-secrets-manager');
const crypto = require('crypto');

class SecretsManager {
  constructor() {
    // Use LocalStack for development, real AWS for production
    this.isDevelopment = process.env.NODE_ENV === 'development';
    
    if (this.isDevelopment) {
      // LocalStack configuration
      this.client = new SecretsManagerClient({
        region: process.env.AWS_REGION || 'us-west-2',
        endpoint: 'http://localstack:4566',
        credentials: {
          accessKeyId: 'test',
          secretAccessKey: 'test'
        },
        tls: false,
        forcePathStyle: true,
        requestHandler: {
          requestTimeout: 5000, // 5 second timeout
          httpsAgent: false
        }
      });
      console.log('🔧 SecretsManager configured for LocalStack with 5s timeout');
    } else {
      // Production AWS configuration
      this.client = new SecretsManagerClient({
        region: process.env.AWS_REGION || 'us-west-2'
      });
      console.log('☁️ SecretsManager configured for AWS');
    }
    
    this.secretPrefix = 'turnkey-platform/salesforce';
  }

    async storeCodeVerifier(connectionId, codeVerifier) {
      const secretName = `${this.secretPrefix}/${connectionId}/pkce`;
      console.log(`📝 Storing PKCE code verifier in ${this.isDevelopment ? 'LocalStack' : 'AWS Secrets Manager'} for ${connectionId}`);
      
      const secretValue = {
        codeVerifier: this.encrypt(codeVerifier),
        createdAt: new Date().toISOString()
      };

      try {
        const createCommand = new CreateSecretCommand({
          Name: secretName,
          SecretString: JSON.stringify(secretValue),
          Description: `PKCE code verifier for connection ${connectionId}`
        });
        
        await this.client.send(createCommand);
        console.log(`Created PKCE secret: ${secretName}`);
      } catch (error) {
        console.error(`Error storing code verifier:`, error);
        throw error;
      }
    }

    async getCodeVerifier(connectionId) {
      const secretName = `${this.secretPrefix}/${connectionId}/pkce`;
      console.log(`📖 Getting PKCE code verifier from ${this.isDevelopment ? 'LocalStack' : 'AWS Secrets Manager'} for ${connectionId}`);
      
      try {
        const command = new GetSecretValueCommand({
          SecretId: secretName
        });
        
        const response = await this.client.send(command);
        const secretValue = JSON.parse(response.SecretString);
        
        return this.decrypt(secretValue.codeVerifier);
      } catch (error) {
        if (error.name === 'ResourceNotFoundException') {
          return null;
        }
        throw error;
      }
    }

    async deleteCodeVerifier(connectionId) {
      const secretName = `${this.secretPrefix}/${connectionId}/pkce`;
      console.log(`🗑️ Deleting PKCE code verifier from ${this.isDevelopment ? 'LocalStack' : 'AWS Secrets Manager'} for ${connectionId}`);
      
      try {
        const command = new DeleteSecretCommand({
          SecretId: secretName,
          ForceDeleteWithoutRecovery: true
        });
        
        await this.client.send(command);
        console.log(`Deleted PKCE secret: ${secretName}`);
      } catch (error) {
        if (error.name === 'ResourceNotFoundException') {
          console.warn(`PKCE secret ${secretName} not found, skipping deletion.`);
          return;
        }
        throw error;
      }
    }

    async storeCredentials(connectionId, consumerKey, consumerSecret) {
      const secretName = `${this.secretPrefix}/${connectionId}`;
      console.log(`📝 Storing credentials in ${this.isDevelopment ? 'LocalStack' : 'AWS Secrets Manager'} for ${connectionId}`);
      
      const secretValue = {
        consumerKey: this.encrypt(consumerKey),
        consumerSecret: this.encrypt(consumerSecret),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

    try {
      // Try to update existing secret
      const updateCommand = new UpdateSecretCommand({
        SecretId: secretName,
        SecretString: JSON.stringify(secretValue)
      });
      
      await this.client.send(updateCommand);
      console.log(`Updated secret: ${secretName}`);
    } catch (error) {
      if (error.name === 'ResourceNotFoundException') {
        // Create new secret if it doesn't exist
        const createCommand = new CreateSecretCommand({
          Name: secretName,
          SecretString: JSON.stringify(secretValue),
          Description: `Salesforce credentials for connection ${connectionId}`
        });
        
        await this.client.send(createCommand);
        console.log(`Created secret: ${secretName}`);
      } else {
        throw error;
      }
    }
  }

  async getCredentials(connectionId) {
    const secretName = `${this.secretPrefix}/${connectionId}`;
    console.log(`📖 Getting credentials from ${this.isDevelopment ? 'LocalStack' : 'AWS Secrets Manager'} for ${connectionId}`);
    
    try {
      const command = new GetSecretValueCommand({
        SecretId: secretName
      });
      
      const response = await this.client.send(command);
      const secretValue = JSON.parse(response.SecretString);
      
      return {
        consumerKey: this.decrypt(secretValue.consumerKey),
        consumerSecret: this.decrypt(secretValue.consumerSecret),
        createdAt: secretValue.createdAt,
        updatedAt: secretValue.updatedAt
      };
    } catch (error) {
      if (error.name === 'ResourceNotFoundException') {
        return null;
      }
      throw error;
    }
  }

  async deleteCredentials(connectionId) {
    const secretName = `${this.secretPrefix}/${connectionId}`;
    
    try {
      const command = new DeleteSecretCommand({
        SecretId: secretName,
        ForceDeleteWithoutRecovery: true
      });
      
      await this.client.send(command);
      console.log(`Deleted secret: ${secretName}`);
    } catch (error) {
      if (error.name === 'ResourceNotFoundException') {
        // Secret doesn't exist, that's fine
        return;
      }
      throw error;
    }
  }

  encrypt(text) {
    const algorithm = 'aes-256-gcm';
    const key = this.getEncryptionKey();
    const iv = crypto.randomBytes(16);
    
    const cipher = crypto.createCipheriv(algorithm, key, iv);
    cipher.setAAD(Buffer.from('turnkey-platform'));
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex')
    };
  }

  decrypt(encryptedData) {
    const algorithm = 'aes-256-gcm';
    const key = this.getEncryptionKey();
    
    const decipher = crypto.createDecipheriv(algorithm, key, Buffer.from(encryptedData.iv, 'hex'));
    decipher.setAAD(Buffer.from('turnkey-platform'));
    decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
    
    let decrypted = decipher.update(encryptedData.encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }

  getEncryptionKey() {
    // In production, this should come from environment variables or AWS KMS
    const key = process.env.ENCRYPTION_KEY || 'turnkey-platform-default-key-change-in-production';
    // Ensure key is 32 bytes for AES-256
    return crypto.createHash('sha256').update(key).digest();
  }
}

module.exports = SecretsManager;
