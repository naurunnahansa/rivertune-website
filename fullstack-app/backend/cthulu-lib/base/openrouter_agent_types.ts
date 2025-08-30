import { ConversationMemory, DataStore } from './openrouter_memory';
import { ToolCall, ToolResult, ToolDefinition } from './openrouter_tool';

export { DataStore };
export type { DataStoreCallback, MemoryConfig } from './openrouter_memory';

export enum Role {
  SYSTEM = 'system',
  USER = 'user',
  ASSISTANT = 'assistant',
  TOOL = 'tool'
}

export enum OpenRouterModel {
  GPT4o = 'openai/gpt-4o',
  GPT4oMini = 'openai/gpt-4o-mini',
  o3Mini = 'openai/o3-mini',
  o3 = 'openai/o3',
  DeepSeekV3 = 'deepseek/deepseek-v3',
  DeepSeekCoder = 'deepseek/deepseek-coder',
  Gemini2dot5Pro = 'google/gemini-2.5-pro',
  Gemini2dot5Flash = 'google/gemini-2.5-flash',
  Gemini2dot5FlashLite = 'google/gemini-2.5-flash-lite-preview-06-17',
  SonarReasoningPro = 'perplexity/sonar-reasoning-pro'
}

export interface AgentMessage {
  role: Role;
  content: string;
  tool_calls?: ToolCall[];
  tool_call_id?: string;
}

interface TokenUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface OpenRouterResponse {
  content: string;
  model: string;
  tool_calls?: ToolCall[];
  usage: TokenUsage;
}

export interface StreamResponse {
  content: string;
  tool_calls?: ToolCall[];
  usage?: TokenUsage;
}

export interface StructuredResponse<T> {
  content: string;
  parsed_output: T;
  model: string;
  usage: TokenUsage;
}

export interface ToolCallingResponse {
  content: string;
  tool_calls?: ToolCall[];
  tool_results?: ToolResult[];
  final_response?: string;
  usage?: TokenUsage;
}

export interface AgentConfig {
  model?: OpenRouterModel;
  apiKey?: string;
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  tools?: ToolDefinition[];
  tool_choice?: 'auto' | 'none' | { type: 'function'; function: { name: string } };
  defaultStructuredOptions?: StructuredOptions;
  max_tool_calls?: number;
}

export type AgentOptions = Partial<AgentConfig> & {
  response_format?: any;
};

export type StructuredOptions = AgentOptions;

export interface RunOptions extends AgentOptions {
  memory?: ConversationMemory;
  useTools?: boolean;
  stream?: boolean;
  structuredOutput?: {
    schema: any;
    name?: string;
  };
  // Observability context
  userId?: string;
  orgId?: string;
}
