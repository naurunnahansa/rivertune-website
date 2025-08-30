import { Subject, Observable, BehaviorSubject } from 'rxjs';
import { filter, map } from 'rxjs/operators';

import { AgentMessage, OpenRouterModel } from '../base/openrouter_agent_types';
import { ToolCall, ToolResult } from '../base/openrouter_tool';

// =============================================================================
//  OBSERVABILITY EVENT TYPES
// =============================================================================

export enum AgentEventType {
  AGENT_INITIALIZED = 'agent_initialized',
  MEMORY_UPDATED = 'memory_updated',
  INPUT_RECEIVED = 'input_received',
  TOOL_INPUT = 'tool_input',
  TOOL_OUTPUT = 'tool_output',
  COMPLETION_OUTPUT = 'completion_output',
  FINAL_OUTPUT = 'final_output',
  ERROR = 'error',
  CONFIG_UPDATED = 'config_updated',
  MEMORY_CLEARED = 'memory_cleared',
  STREAM_CHUNK = 'stream_chunk',
  COMPLETION_REQUEST_MESSAGES = 'completion_request_messages'
}

export interface BaseAgentEvent {
  type: AgentEventType;
  timestamp: Date;
  agentId: string;
}

export interface AgentInitializedEvent extends BaseAgentEvent {
  type: AgentEventType.AGENT_INITIALIZED;
  config: {
    model: OpenRouterModel;
    hasMemory: boolean;
    hasTools: boolean;
    availableTools: string[];
  };
}

export interface MemoryUpdatedEvent extends BaseAgentEvent {
  type: AgentEventType.MEMORY_UPDATED;
  operation: 'add' | 'clear' | 'reset' | 'truncate';
  message?: AgentMessage;
  messageCount: number;
  memorySize: number;
}

export interface InputReceivedEvent extends BaseAgentEvent {
  type: AgentEventType.INPUT_RECEIVED;
  input: string;
  options?: any;
  structured: boolean;
  schema?: string; // Schema name if structured
}

export interface ToolInputEvent extends BaseAgentEvent {
  type: AgentEventType.TOOL_INPUT;
  toolCall: ToolCall;
  toolName: string;
  arguments: any;
}

export interface ToolOutputEvent extends BaseAgentEvent {
  type: AgentEventType.TOOL_OUTPUT;
  toolResult: ToolResult;
  toolName: string;
  success: boolean;
  executionTime: number;
}

export interface CompletionOutputEvent extends BaseAgentEvent {
  type: AgentEventType.COMPLETION_OUTPUT;
  content: string;
  model: string;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
  toolCalls?: ToolCall[];
  structured: boolean;
  parsedOutput?: any;
}

export interface FinalOutputEvent extends BaseAgentEvent {
  type: AgentEventType.FINAL_OUTPUT;
  output: string | any;
  structured: boolean;
  totalTokens?: number;
  totalExecutionTime: number;
  toolsUsed: string[];
}

export interface ErrorEvent extends BaseAgentEvent {
  type: AgentEventType.ERROR;
  error: Error;
  context: string;
  operation: string;
}

export interface ConfigUpdatedEvent extends BaseAgentEvent {
  type: AgentEventType.CONFIG_UPDATED;
  oldConfig: any;
  newConfig: any;
  changes: string[];
}

export interface MemoryClearedEvent extends BaseAgentEvent {
  type: AgentEventType.MEMORY_CLEARED;
  operation: 'clear' | 'reset';
  preservedMessages: number;
}

export interface StreamChunkEvent extends BaseAgentEvent {
  type: AgentEventType.STREAM_CHUNK;
  chunk: string;
  isComplete: boolean;
  accumulated: string;
}

export interface CompletionRequestMessagesEvent extends BaseAgentEvent {
  type: AgentEventType.COMPLETION_REQUEST_MESSAGES;
  messages: AgentMessage[];
  model: string;
  options: any; // Contains temperature, max_tokens, etc.
}

export type AgentEvent =
  | AgentInitializedEvent
  | MemoryUpdatedEvent
  | InputReceivedEvent
  | ToolInputEvent
  | ToolOutputEvent
  | CompletionOutputEvent
  | FinalOutputEvent
  | ErrorEvent
  | ConfigUpdatedEvent
  | MemoryClearedEvent
  | StreamChunkEvent
  | CompletionRequestMessagesEvent;

// =============================================================================
// 🔍 OBSERVABILITY MANAGER
// =============================================================================

export interface ObservabilityConfig {
  enableLogging?: boolean;
  enableMetrics?: boolean;
  bufferSize?: number;
  logLevel?: 'debug' | 'info' | 'warn' | 'error';
}

export class AgentObservabilityManager {
  private eventSubject = new Subject<AgentEvent>();
  private metricsSubject = new BehaviorSubject<AgentMetrics>(this.getInitialMetrics());
  private config: ObservabilityConfig;
  private agentId: string;
  private startTime: Date;
  private operationStartTimes = new Map<string, Date>();

  constructor(agentId: string, config: ObservabilityConfig = {}) {
    this.agentId = agentId;
    this.config = {
      enableLogging: true,
      enableMetrics: true,
      bufferSize: 1000,
      logLevel: 'info',
      ...config,
    };
    this.startTime = new Date();
  }

  // =============================================================================
  // 📡 EVENT EMISSION METHODS
  // =============================================================================

  emitAgentInitialized(initConfig: AgentInitializedEvent['config']): void {
    const event: AgentInitializedEvent = {
      type: AgentEventType.AGENT_INITIALIZED,
      timestamp: new Date(),
      agentId: this.agentId,
      config: initConfig,
    };

    this.emitEvent(event);
    this.updateMetrics(event);
  }

  emitMemoryUpdated(operation: MemoryUpdatedEvent['operation'], message?: AgentMessage, messageCount = 0, memorySize = 0): void {
    const event: MemoryUpdatedEvent = {
      type: AgentEventType.MEMORY_UPDATED,
      timestamp: new Date(),
      agentId: this.agentId,
      operation,
      message,
      messageCount,
      memorySize,
    };

    this.emitEvent(event);
    this.updateMetrics(event);
  }

  emitInputReceived(input: string, options?: any, structured = false, schema?: string): void {
    const event: InputReceivedEvent = {
      type: AgentEventType.INPUT_RECEIVED,
      timestamp: new Date(),
      agentId: this.agentId,
      input,
      options,
      structured,
      schema,
    };

    this.emitEvent(event);
    this.updateMetrics(event);
    this.startOperation('processing');
  }

  emitToolInput(toolCall: ToolCall): void {
    const event: ToolInputEvent = {
      type: AgentEventType.TOOL_INPUT,
      timestamp: new Date(),
      agentId: this.agentId,
      toolCall,
      toolName: toolCall.function.name,
      arguments: JSON.parse(toolCall.function.arguments),
    };

    this.emitEvent(event);
    this.updateMetrics(event);
    this.startOperation(`tool_${toolCall.function.name}`);
  }

  emitToolOutput(toolResult: ToolResult, toolName: string, success: boolean): void {
    const executionTime = this.endOperation(`tool_${toolName}`);

    const event: ToolOutputEvent = {
      type: AgentEventType.TOOL_OUTPUT,
      timestamp: new Date(),
      agentId: this.agentId,
      toolResult,
      toolName,
      success,
      executionTime,
    };

    this.emitEvent(event);
    this.updateMetrics(event);
  }

  emitCompletionOutput(
    content: string,
    model: string,
    usage?: CompletionOutputEvent['usage'],
    toolCalls?: ToolCall[],
    structured = false,
    parsedOutput?: any,
  ): void {
    const event: CompletionOutputEvent = {
      type: AgentEventType.COMPLETION_OUTPUT,
      timestamp: new Date(),
      agentId: this.agentId,
      content,
      model,
      usage,
      toolCalls,
      structured,
      parsedOutput,
    };

    this.emitEvent(event);
    this.updateMetrics(event);
  }

  emitFinalOutput(output: any, structured: boolean, totalTokens?: number, toolsUsed: string[] = []): void {
    const totalExecutionTime = this.endOperation('processing');

    const event: FinalOutputEvent = {
      type: AgentEventType.FINAL_OUTPUT,
      timestamp: new Date(),
      agentId: this.agentId,
      output,
      structured,
      totalTokens,
      totalExecutionTime,
      toolsUsed,
    };

    this.emitEvent(event);
    this.updateMetrics(event);
  }

  emitError(error: Error, context: string, operation: string): void {
    const event: ErrorEvent = {
      type: AgentEventType.ERROR,
      timestamp: new Date(),
      agentId: this.agentId,
      error,
      context,
      operation,
    };

    this.emitEvent(event);
    this.updateMetrics(event);
  }

  emitConfigUpdated(oldConfig: any, newConfig: any): void {
    const changes = this.getConfigChanges(oldConfig, newConfig);

    const event: ConfigUpdatedEvent = {
      type: AgentEventType.CONFIG_UPDATED,
      timestamp: new Date(),
      agentId: this.agentId,
      oldConfig,
      newConfig,
      changes,
    };

    this.emitEvent(event);
  }

  emitMemoryCleared(operation: 'clear' | 'reset', preservedMessages: number): void {
    const event: MemoryClearedEvent = {
      type: AgentEventType.MEMORY_CLEARED,
      timestamp: new Date(),
      agentId: this.agentId,
      operation,
      preservedMessages,
    };

    this.emitEvent(event);
    this.updateMetrics(event);
  }

  emitStreamChunk(chunk: string, isComplete: boolean, accumulated: string): void {
    const event: StreamChunkEvent = {
      type: AgentEventType.STREAM_CHUNK,
      timestamp: new Date(),
      agentId: this.agentId,
      chunk,
      isComplete,
      accumulated,
    };

    this.emitEvent(event);
  }

  emitCompletionRequestMessages(messages: AgentMessage[], model: string, options: any): void {
    const event: CompletionRequestMessagesEvent = {
      type: AgentEventType.COMPLETION_REQUEST_MESSAGES,
      timestamp: new Date(),
      agentId: this.agentId,
      messages,
      model,
      options,
    };
    this.emitEvent(event);
  }

  // =============================================================================
  //  OBSERVABLE GETTERS
  // =============================================================================

  /**
   * Get observable for all events
   */
  get events$(): Observable<AgentEvent> {
    return this.eventSubject.asObservable();
  }

  /**
   * Get observable for specific event types
   */
  getEventsByType<T extends AgentEvent>(type: AgentEventType): Observable<T> {
    return this.events$.pipe(
      filter(event => event.type === type),
      map(event => event as T),
    );
  }

  /**
   * Get observable for tool events
   */
  get toolEvents$(): Observable<ToolInputEvent | ToolOutputEvent> {
    return this.events$.pipe(
      filter(event => event.type === AgentEventType.TOOL_INPUT || event.type === AgentEventType.TOOL_OUTPUT),
    ) as Observable<ToolInputEvent | ToolOutputEvent>;
  }

  /**
   * Get observable for errors
   */
  get errors$(): Observable<ErrorEvent> {
    return this.getEventsByType<ErrorEvent>(AgentEventType.ERROR);
  }

  /**
   * Get observable for metrics
   */
  get metrics$(): Observable<AgentMetrics> {
    return this.metricsSubject.asObservable();
  }

  // =============================================================================
  // 📈 METRICS AND UTILITIES
  // =============================================================================

  private emitEvent(event: AgentEvent): void {
    if (this.config.enableLogging) {
      this.logEvent(event);
    }

    this.eventSubject.next(event);
  }

  private logEvent(event: AgentEvent): void {
    if (!this.config.enableLogging) return;

    const logLevel = this.getLogLevelForEvent(event);
    const message = this.formatEventLog(event);

    switch (logLevel) {
      case 'debug':
        console.debug(message);
        break;
      case 'info':
        console.info(message);
        break;
      case 'warn':
        console.warn(message);
        break;
      case 'error':
        console.error(message);
        break;
    }
  }

  private getLogLevelForEvent(event: AgentEvent): 'debug' | 'info' | 'warn' | 'error' {
    switch (event.type) {
      case AgentEventType.ERROR:
        return 'error';
      case AgentEventType.TOOL_OUTPUT:
        return (event as ToolOutputEvent).success ? 'info' : 'warn';
      case AgentEventType.STREAM_CHUNK:
        return 'debug';
      default:
        return 'info';
    }
  }

  private formatEventLog(event: AgentEvent): string {
    const timestamp = event.timestamp.toISOString();
    const prefix = `[${timestamp}] [${this.agentId}] [${event.type}]`;

    switch (event.type) {
      case AgentEventType.INPUT_RECEIVED:
        return `${prefix} Input: "${(event as InputReceivedEvent).input.substring(0, 100)}..."`;
      case AgentEventType.TOOL_INPUT:
        return `${prefix} Tool: ${(event as ToolInputEvent).toolName}`;
      case AgentEventType.TOOL_OUTPUT: {
        const toolEvent = event as ToolOutputEvent;
        return `${prefix} Tool: ${toolEvent.toolName} (${toolEvent.success ? 'success' : 'failed'}) - ${toolEvent.executionTime}ms`;
      }
      case AgentEventType.FINAL_OUTPUT: {
        const finalEvent = event as FinalOutputEvent;
        return `${prefix} Completed in ${finalEvent.totalExecutionTime}ms, tools used: [${finalEvent.toolsUsed.join(', ')}]`;
      }
      case AgentEventType.ERROR:
        return `${prefix} Error in ${(event as ErrorEvent).operation}: ${(event as ErrorEvent).error.message}`;
      default:
        return `${prefix} ${JSON.stringify(event)}`;
    }
  }

  private startOperation(operationId: string): void {
    this.operationStartTimes.set(operationId, new Date());
  }

  private endOperation(operationId: string): number {
    const startTime = this.operationStartTimes.get(operationId);
    if (!startTime) return 0;

    const endTime = new Date();
    const duration = endTime.getTime() - startTime.getTime();
    this.operationStartTimes.delete(operationId);
    return duration;
  }

  private getConfigChanges(oldConfig: any, newConfig: any): string[] {
    const changes: string[] = [];
    const allKeys = new Set([...Object.keys(oldConfig), ...Object.keys(newConfig)]);

    for (const key of Array.from(allKeys)) {
      if (oldConfig[key] !== newConfig[key]) {
        changes.push(key);
      }
    }

    return changes;
  }

  private getInitialMetrics(): AgentMetrics {
    return {
      totalInputs: 0,
      totalOutputs: 0,
      totalToolCalls: 0,
      totalErrors: 0,
      totalTokensUsed: 0,
      averageResponseTime: 0,
      memoryUpdates: 0,
      uptime: 0,
      lastActivity: new Date(),
      toolUsageStats: {},
      errorStats: {},
    };
  }

  private updateMetrics(event: AgentEvent): void {
    if (!this.config.enableMetrics) return;

    const currentMetrics = this.metricsSubject.getValue();
    const newMetrics = { ...currentMetrics };

    // Update common metrics
    newMetrics.lastActivity = event.timestamp;
    newMetrics.uptime = event.timestamp.getTime() - this.startTime.getTime();

    // Update specific metrics based on event type
    switch (event.type) {
      case AgentEventType.INPUT_RECEIVED:
        newMetrics.totalInputs++;
        break;

      case AgentEventType.FINAL_OUTPUT: {
        newMetrics.totalOutputs++;
        const finalEvent = event as FinalOutputEvent;
        if (finalEvent.totalTokens) {
          newMetrics.totalTokensUsed += finalEvent.totalTokens;
        }
        // Update average response time
        const responseTime = finalEvent.totalExecutionTime;
        newMetrics.averageResponseTime =
            (newMetrics.averageResponseTime * (newMetrics.totalOutputs - 1) + responseTime) / newMetrics.totalOutputs;
        break;
      }

      case AgentEventType.TOOL_OUTPUT: {
        newMetrics.totalToolCalls++;
        const toolEvent = event as ToolOutputEvent;
        if (!newMetrics.toolUsageStats[toolEvent.toolName]) {
          newMetrics.toolUsageStats[toolEvent.toolName] = { calls: 0, successes: 0, failures: 0 };
        }
        newMetrics.toolUsageStats[toolEvent.toolName].calls++;
        if (toolEvent.success) {
          newMetrics.toolUsageStats[toolEvent.toolName].successes++;
        } else {
          newMetrics.toolUsageStats[toolEvent.toolName].failures++;
        }
        break;
      }

      case AgentEventType.ERROR: {
        newMetrics.totalErrors++;
        const errorEvent = event as ErrorEvent;
        if (!newMetrics.errorStats[errorEvent.operation]) {
          newMetrics.errorStats[errorEvent.operation] = 0;
        }
        newMetrics.errorStats[errorEvent.operation]++;
        break;
      }

      case AgentEventType.MEMORY_UPDATED:
        newMetrics.memoryUpdates++;
        break;
    }

    this.metricsSubject.next(newMetrics);
  }

  /**
   * Get current metrics snapshot
   */
  getCurrentMetrics(): AgentMetrics {
    return this.metricsSubject.getValue();
  }

  /**
   * Reset metrics
   */
  resetMetrics(): void {
    this.metricsSubject.next(this.getInitialMetrics());
  }

  /**
   * Dispose of observables
   */
  dispose(): void {
    this.eventSubject.complete();
    this.metricsSubject.complete();
  }
}

// =============================================================================
//  METRICS INTERFACE
// =============================================================================

export interface AgentMetrics {
  totalInputs: number;
  totalOutputs: number;
  totalToolCalls: number;
  totalErrors: number;
  totalTokensUsed: number;
  averageResponseTime: number; // in milliseconds
  memoryUpdates: number;
  uptime: number; // in milliseconds
  lastActivity: Date;
  toolUsageStats: Record<string, {
    calls: number;
    successes: number;
    failures: number;
  }>;
  errorStats: Record<string, number>; // operation -> error count
}

// =============================================================================
// 🏭 OBSERVABLE AGENT FACTORY
// =============================================================================

export function createObservableAgent(agentId?: string, observabilityConfig?: ObservabilityConfig): AgentObservabilityManager {
  return new AgentObservabilityManager(
    agentId || `agent_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    observabilityConfig,
  );
}