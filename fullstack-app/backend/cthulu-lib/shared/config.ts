// Simple config file for the library
export const config = {
  // API configurations
  apiKeys: {
    openai: process.env.OPENAI_API_KEY || '',
    openRouter: process.env.OPENROUTER_API_KEY || '',
  },
  
  // Observability configurations
  langfuse: {
    enabled: false,
    publicKey: process.env.LANGFUSE_PUBLIC_KEY || '',
    secretKey: process.env.LANGFUSE_SECRET_KEY || '',
    host: process.env.LANGFUSE_HOST || 'https://cloud.langfuse.com',
  },
  
  // Environment
  environment: process.env.NODE_ENV || 'development',
  
  // Agent defaults
  defaultTemperature: 0.7,
  defaultMaxTokens: 4096,
  
  // Memory defaults
  maxMemorySize: 100,
  memoryPersistence: false,
  
  // Tool defaults
  toolTimeout: 30000, // 30 seconds
  maxToolRetries: 3,
};