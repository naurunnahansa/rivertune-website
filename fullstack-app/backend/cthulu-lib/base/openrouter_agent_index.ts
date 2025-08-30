import { Agent } from './openrouter_agent';

// Models and Enums
export { OpenRouterModel } from './openrouter_agent_types';

// Utilities
export {
  supportsStructuredOutputs,
  supportsFunctionCalling,
  getModelProvider,
  getModelName,
  mergeAgentOptions,
  validateStructuredSchema,
  isValidJSON,
  calculateTotalTokens,
  estimateCost,
  repairJson,
  parseJsonWithRepair,
} from './openrouter_agent_utils';

// Main Agent Class
export { Agent } from './openrouter_agent';

// Related Imports
export { ConversationMemory, DataStore } from './openrouter_memory';
export { defaultToolManager } from './openrouter_tool';

// Observability
export {
  AgentObservabilityManager,
  createObservableAgent,
  AgentEventType,
} from '../observability/openrouter_agent_observability';

// Langfuse Observability removed - use custom observability service instead

// Preconfigured Singleton Instance
export const agent = new Agent();

// Re-exports for Convenience
export { z } from 'zod';

// Agent Types
export type {
  AgentMessage,
  OpenRouterResponse,
  StreamResponse,
  StructuredResponse,
  ToolCallingResponse,
  AgentOptions,
  AgentConfig,
} from './openrouter_agent_types';

// Tool Types
export type {
  ToolCall,
  ToolResult,
  ToolDefinition,
  BaseTool,
  ToolManager,
} from './openrouter_tool';

// Memory Types
export type {
  DataStoreCallback,
  MemoryConfig,
} from './openrouter_memory';

// Observability Types
export type {
  AgentEvent,
  AgentInitializedEvent,
  MemoryUpdatedEvent,
  InputReceivedEvent,
  ToolInputEvent,
  ToolOutputEvent,
  CompletionOutputEvent,
  FinalOutputEvent,
  ErrorEvent,
  ConfigUpdatedEvent,
  MemoryClearedEvent,
  StreamChunkEvent,
  AgentMetrics,
  ObservabilityConfig,
} from '../observability/openrouter_agent_observability';

// Langfuse Observability Types removed - use custom observability service instead