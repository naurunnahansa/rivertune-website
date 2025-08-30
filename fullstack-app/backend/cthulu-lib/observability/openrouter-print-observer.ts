import { Subscription } from 'rxjs';

import { AgentObservabilityManager, AgentEvent, AgentEventType, ErrorEvent, ToolOutputEvent, InputReceivedEvent, FinalOutputEvent, ToolInputEvent, StreamChunkEvent, MemoryUpdatedEvent, AgentInitializedEvent, ConfigUpdatedEvent, MemoryClearedEvent, CompletionOutputEvent } from './openrouter_agent_observability';

/**
 * Observes events from an AgentObservabilityManager and prints them to the console.
 */
export class PrintObserver {
  private subscription: Subscription | null = null;
  private agentManager: AgentObservabilityManager;

  constructor(agentManager: AgentObservabilityManager) {
    this.agentManager = agentManager;
  }

  /**
   * Starts observing and printing events.
   */
  start(): void {
    if (this.subscription) {
      console.warn('PrintObserver already started.');
      return;
    }

    this.subscription = this.agentManager.events$.subscribe({
      next: (event) => this.printEvent(event),
      error: (err) => console.error('PrintObserver encountered an error:', err),
      complete: () => console.info('PrintObserver stream completed.'),
    });

    console.info(`PrintObserver started for agent: ${this.agentManager['agentId']}`);
  }

  /**
   * Stops observing events.
   */
  stop(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
      this.subscription = null;
      console.info(`PrintObserver stopped for agent: ${this.agentManager['agentId']}`);
    } else {
      console.warn('PrintObserver is not started.');
    }
  }

  private printEvent(event: AgentEvent): void {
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
    const prefix = `[${timestamp}] [${event.agentId}] [${event.type}]`;

    switch (event.type) {
      case AgentEventType.INPUT_RECEIVED:
        return `${prefix} Input: "${(event as InputReceivedEvent).input?.substring(0, 100) || ''}..."`;
      case AgentEventType.TOOL_INPUT: {
        const toolInputEvent = event as ToolInputEvent;
        return `${prefix} Tool Call: ${toolInputEvent.toolName} Args: ${JSON.stringify(toolInputEvent.arguments)}`;
      }
      case AgentEventType.TOOL_OUTPUT: {
        const toolOutputEvent = event as ToolOutputEvent;
        return `${prefix} Tool Result: ${toolOutputEvent.toolName} (${toolOutputEvent.success ? 'success' : 'failed'}) - ${toolOutputEvent.executionTime}ms`;
      }
      case AgentEventType.COMPLETION_OUTPUT: {
        const completionEvent = event as CompletionOutputEvent;
        return `${prefix} Completion: ${completionEvent.model}, Tokens: ${completionEvent.usage?.total_tokens || 'N/A'}, Tool Calls: ${completionEvent.toolCalls?.length || 0}`;
      }
      case AgentEventType.FINAL_OUTPUT: {
        const finalEvent = event as FinalOutputEvent;
        return `${prefix} Final Output (${finalEvent.structured ? 'structured' : 'text'}): Completed in ${finalEvent.totalExecutionTime}ms, tools used: [${finalEvent.toolsUsed.join(', ')}]`;
      }
      case AgentEventType.ERROR:
        return `${prefix} Error in ${(event as ErrorEvent).operation}: ${(event as ErrorEvent).error.message}`;
      case AgentEventType.MEMORY_UPDATED: {
        const memoryEvent = event as MemoryUpdatedEvent;
        return `${prefix} Memory Updated: ${memoryEvent.operation}, Count: ${memoryEvent.messageCount}, Size: ${memoryEvent.memorySize}`;
      }
      case AgentEventType.STREAM_CHUNK: {
        const streamEvent = event as StreamChunkEvent;
        return `${prefix} Stream Chunk (${streamEvent.isComplete ? 'Complete' : 'Partial'}): "${streamEvent.chunk.substring(0, 50)}..."`;
      }
      case AgentEventType.AGENT_INITIALIZED: {
        const initEvent = event as AgentInitializedEvent;
        return `${prefix} Agent Initialized: Model: ${initEvent.config.model}, Tools: ${initEvent.config.availableTools.join(', ')}, Memory: ${initEvent.config.hasMemory}`;
      }
      case AgentEventType.CONFIG_UPDATED: {
        const configEvent = event as ConfigUpdatedEvent;
        return `${prefix} Config Updated: Changes: ${configEvent.changes.join(', ')}`;
      }
      case AgentEventType.MEMORY_CLEARED: {
        const memClearEvent = event as MemoryClearedEvent;
        return `${prefix} Memory Cleared: Operation: ${memClearEvent.operation}, Preserved: ${memClearEvent.preservedMessages}`;
      }
      default:
        // Fallback for any unhandled event types
        return `${prefix} ${JSON.stringify(event)}`;
    }
  }
}

// Example Usage (assuming you have an agentManager instance):
// const agentManager = new AgentObservabilityManager('my-agent-id');
// const printObserver = new PrintObserver(agentManager);
// printObserver.start();

// To stop observing later:
// printObserver.stop();