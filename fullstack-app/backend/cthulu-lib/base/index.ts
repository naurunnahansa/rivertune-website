// Main Agent exports
export { Agent } from './openrouter_agent.js';
export { ConversationMemory } from './openrouter_memory.js';
export { ToolManager, defaultToolManager } from './openrouter_tool.js';

// Types
export type {
  AgentEvent
} from './openrouter_agent.js';

export type {
  AgentMessage,
  StructuredResponse,
  AgentConfig,
  RunOptions,
} from './openrouter_agent_types.js';

export { OpenRouterModel, Role } from './openrouter_agent_types.js';

// Observability exports
export { AgentObservabilityManager } from '../observability/openrouter_agent_observability.js';
export { openRouterLangfuseObserver } from '../observability/openrouter-langfuse-observer.js';

// Utils
export {
  validateStructuredSchema,
  makeSchemaOpenAICompatible,
  isOpenAICompatibleSchema,
  completionToAgentMessages,
} from './openrouter_agent_utils.js';

// Re-export zod for convenience
export { z } from 'zod'; 