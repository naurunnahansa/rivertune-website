import { Subscription } from 'rxjs';
import { WebSocket } from 'ws';

import {
  AgentObservabilityManager,
  AgentEvent,
  AgentEventType,
  ErrorEvent,
  ToolOutputEvent,
  InputReceivedEvent,
  FinalOutputEvent,
  ToolInputEvent,
  StreamChunkEvent,
  MemoryUpdatedEvent,
  AgentInitializedEvent,
  CompletionOutputEvent,
} from './openrouter_agent_observability';

// =============================================================================
// 🔌 WEBSOCKET OBSERVER TYPES
// =============================================================================

export interface WebSocketObserverConfig {
  enableLogging?: boolean;
  maxClients?: number;
  heartbeatInterval?: number;
  eventFilter?: AgentEventType[];
  includeMetadata?: boolean;
}

export interface WebSocketMessage {
  type: 'event' | 'metrics' | 'heartbeat' | 'error';
  timestamp: string;
  agentId: string;
  data: any;
}

export interface WebSocketClient {
  id: string;
  ws: WebSocket;
  isAlive: boolean;
  connectedAt: Date;
  subscriptions?: AgentEventType[];
}

// =============================================================================
// 🔌 WEBSOCKET OBSERVER
// =============================================================================

/**
 * Observes events from an AgentObservabilityManager and broadcasts them to WebSocket clients.
 */
export class WebSocketObserver {
  private subscription: Subscription | null = null;
  private metricsSubscription: Subscription | null = null;
  private agentManager: AgentObservabilityManager;
  private clients = new Map<string, WebSocketClient>();
  private config: WebSocketObserverConfig;
  private heartbeatInterval?: ReturnType<typeof setTimeout>;
  private clientIdCounter = 0;

  constructor(agentManager: AgentObservabilityManager, config: WebSocketObserverConfig = {}) {
    this.agentManager = agentManager;
    this.config = {
      enableLogging: false,
      maxClients: 50,
      heartbeatInterval: 30000, // 30 seconds
      includeMetadata: true,
      ...config,
    };
  }

  // =============================================================================
  // 🚀 LIFECYCLE METHODS
  // =============================================================================

  /**
   * Starts observing events and broadcasting to connected clients.
   */
  start(): void {
    if (this.subscription) {
      this.log('WebSocketObserver already started.');
      return;
    }

    this.subscription = this.agentManager.events$.subscribe({
      next: (event) => this.broadcastEvent(event),
      error: (err) => {
        this.log('WebSocketObserver encountered an error:', err);
        this.broadcastError(err);
      },
      complete: () => this.log('WebSocketObserver stream completed.'),
    });

    this.metricsSubscription = this.agentManager.metrics$.subscribe({
      next: (metrics) => this.broadcastMetrics(metrics),
      error: (err) => this.log('Metrics subscription error:', err),
    });

    this.startHeartbeat();
    this.log(`WebSocketObserver started for agent: ${this.getAgentId()}`);
  }

  /**
   * Stops observing events and closes all client connections.
   */
  stop(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
      this.subscription = null;
    }

    if (this.metricsSubscription) {
      this.metricsSubscription.unsubscribe();
      this.metricsSubscription = null;
    }

    this.stopHeartbeat();
    this.disconnectAllClients();
    this.log(`WebSocketObserver stopped for agent: ${this.getAgentId()}`);
  }

  // =============================================================================
  // 👥 CLIENT MANAGEMENT
  // =============================================================================

  /**
   * Adds a new WebSocket client.
   */
  addClient(ws: WebSocket, subscriptions?: AgentEventType[]): string {
    if (this.clients.size >= this.config.maxClients!) {
      ws.close(1013, 'Maximum clients reached');
      throw new Error('Maximum WebSocket clients reached');
    }

    const clientId = `client_${++this.clientIdCounter}_${Date.now()}`;
    const client: WebSocketClient = {
      id: clientId,
      ws,
      isAlive: true,
      connectedAt: new Date(),
      subscriptions,
    };

    this.clients.set(clientId, client);

    ws.on('close', () => this.removeClient(clientId));
    ws.on('error', (error: Error) => {
      this.log(`WebSocket error for client ${clientId}:`, error);
      this.removeClient(clientId);
    });

    ws.on('message', (data: Buffer | string) => {
      try {
        const message = JSON.parse(data.toString());
        this.handleClientMessage(clientId, message);
      } catch (error) {
        this.log(`Invalid message from client ${clientId}:`, error);
      }
    });

    this.sendToClient(clientId, {
      type: 'event',
      timestamp: new Date().toISOString(),
      agentId: this.getAgentId(),
      data: {
        type: 'client_connected',
        clientId,
        agentId: this.getAgentId(),
        availableEvents: Object.values(AgentEventType),
      },
    });

    this.log(`Client ${clientId} connected. Total clients: ${this.clients.size}`);
    return clientId;
  }

  /**
   * Removes a WebSocket client.
   */
  removeClient(clientId: string): void {
    const client = this.clients.get(clientId);
    if (client) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.close();
      }
      this.clients.delete(clientId);
      this.log(`Client ${clientId} disconnected. Total clients: ${this.clients.size}`);
    }
  }

  /**
   * Disconnects all clients.
   */
  private disconnectAllClients(): void {
    this.clients.forEach((client, clientId) => {
      client.ws.close(1000, 'Observer stopped');
      this.clients.delete(clientId);
    });
  }

  /**
   * Updates a client's event subscriptions.
   */
  updateClientSubscriptions(clientId: string, subscriptions: AgentEventType[]): void {
    const client = this.clients.get(clientId);
    if (client) {
      client.subscriptions = subscriptions;
      this.sendToClient(clientId, {
        type: 'event',
        timestamp: new Date().toISOString(),
        agentId: this.getAgentId(),
        data: {
          type: 'subscriptions_updated',
          subscriptions,
        },
      });
    }
  }

  // =============================================================================
  // 📡 MESSAGE BROADCASTING
  // =============================================================================

  private broadcastEvent(event: AgentEvent): void {
    if (this.config.eventFilter && !this.config.eventFilter.includes(event.type)) {
      return;
    }

    const message: WebSocketMessage = {
      type: 'event',
      timestamp: event.timestamp.toISOString(),
      agentId: event.agentId,
      data: this.formatEventForWebSocket(event),
    };

    this.broadcast(message, event.type);
  }

  private broadcastMetrics(metrics: any): void {
    const message: WebSocketMessage = {
      type: 'metrics',
      timestamp: new Date().toISOString(),
      agentId: this.getAgentId(),
      data: metrics,
    };

    this.broadcast(message);
  }

  private broadcastError(error: Error): void {
    const message: WebSocketMessage = {
      type: 'error',
      timestamp: new Date().toISOString(),
      agentId: this.getAgentId(),
      data: {
        message: error.message,
        stack: error.stack,
      },
    };

    this.broadcast(message);
  }

  private broadcast(message: WebSocketMessage, eventType?: AgentEventType): void {
    const messageStr = JSON.stringify(message);

    this.clients.forEach((client, clientId) => {
      if (eventType && client.subscriptions && !client.subscriptions.includes(eventType)) {
        return;
      }

      if (client.ws.readyState === WebSocket.OPEN) {
        try {
          client.ws.send(messageStr);
        } catch (error) {
          this.log(`Failed to send message to client ${clientId}:`, error);
          this.removeClient(clientId);
        }
      } else {
        this.removeClient(clientId);
      }
    });
  }

  private sendToClient(clientId: string, message: WebSocketMessage): void {
    const client = this.clients.get(clientId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(JSON.stringify(message));
      } catch (error) {
        this.log(`Failed to send message to client ${clientId}:`, error);
        this.removeClient(clientId);
      }
    }
  }

  // =============================================================================
  // 💬 CLIENT MESSAGE HANDLING
  // =============================================================================

  private handleClientMessage(clientId: string, message: any): void {
    switch (message.type) {
      case 'subscribe':
        if (Array.isArray(message.events)) {
          this.updateClientSubscriptions(clientId, message.events);
        }
        break;
      case 'ping':
        this.sendToClient(clientId, {
          type: 'heartbeat',
          timestamp: new Date().toISOString(),
          agentId: this.getAgentId(),
          data: { type: 'pong' },
        });
        break;
      case 'get_metrics':
        this.sendToClient(clientId, {
          type: 'metrics',
          timestamp: new Date().toISOString(),
          agentId: this.getAgentId(),
          data: this.agentManager.getCurrentMetrics(),
        });
        break;
    }
  }

  // =============================================================================
  // ❤️ HEARTBEAT MECHANISM
  // =============================================================================

  private startHeartbeat(): void {
    if (this.config.heartbeatInterval! > 0) {
      this.heartbeatInterval = setInterval(() => {
        this.sendHeartbeat();
      }, this.config.heartbeatInterval!);
    }
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = undefined;
    }
  }

  private sendHeartbeat(): void {
    const message: WebSocketMessage = {
      type: 'heartbeat',
      timestamp: new Date().toISOString(),
      agentId: this.getAgentId(),
      data: {
        type: 'ping',
        clientCount: this.clients.size,
      },
    };

    this.broadcast(message);
  }

  // =============================================================================
  // 🎨 EVENT FORMATTING
  // =============================================================================

  private formatEventForWebSocket(event: AgentEvent): any {
    const baseData = {
      type: event.type,
      timestamp: event.timestamp.toISOString(),
      agentId: event.agentId,
    };

    switch (event.type) {
      case AgentEventType.INPUT_RECEIVED: {
        const inputEvent = event as InputReceivedEvent;
        return {
          ...baseData,
          input: inputEvent.input,
          structured: inputEvent.structured,
          schema: inputEvent.schema,
        };
      };

      case AgentEventType.TOOL_INPUT: {
        const toolInputEvent = event as ToolInputEvent;
        return {
          ...baseData,
          toolName: toolInputEvent.toolName,
          arguments: toolInputEvent.arguments,
        };
      };

      case AgentEventType.TOOL_OUTPUT: {
        const toolOutputEvent = event as ToolOutputEvent;
        return {
          ...baseData,
          toolName: toolOutputEvent.toolName,
          success: toolOutputEvent.success,
          executionTime: toolOutputEvent.executionTime,
        };
      };

      case AgentEventType.COMPLETION_OUTPUT: {
        const completionEvent = event as CompletionOutputEvent;
        return {
          ...baseData,
          content: completionEvent.content,
          model: completionEvent.model,
          usage: completionEvent.usage,
          toolCalls: completionEvent.toolCalls?.length || 0,
          structured: completionEvent.structured,
        };
      };

      case AgentEventType.FINAL_OUTPUT: {
        const finalEvent = event as FinalOutputEvent;
        return {
          ...baseData,
          output: finalEvent.output,
          structured: finalEvent.structured,
          totalTokens: finalEvent.totalTokens,
          totalExecutionTime: finalEvent.totalExecutionTime,
          toolsUsed: finalEvent.toolsUsed,
        };
      }

      case AgentEventType.ERROR: {
        const errorEvent = event as ErrorEvent;
        return {
          ...baseData,
          error: {
            message: errorEvent.error.message,
            context: errorEvent.context,
            operation: errorEvent.operation,
          },
        };
      }

      case AgentEventType.STREAM_CHUNK: {
        const streamEvent = event as StreamChunkEvent;
        return {
          ...baseData,
          chunk: streamEvent.chunk,
          isComplete: streamEvent.isComplete,
        };
      }

      case AgentEventType.MEMORY_UPDATED: {
        const memoryEvent = event as MemoryUpdatedEvent;
        return {
          ...baseData,
          operation: memoryEvent.operation,
          messageCount: memoryEvent.messageCount,
          memorySize: memoryEvent.memorySize,
        };
      }

      case AgentEventType.AGENT_INITIALIZED: {
        const initEvent = event as AgentInitializedEvent;
        return {
          ...baseData,
          config: initEvent.config,
        };
      }

      default:
        return baseData;
    }
  }

  // =============================================================================
  // 🛠️ UTILITY METHODS
  // =============================================================================

  private getAgentId(): string {
    return this.agentManager['agentId'] || 'unknown';
  }

  private log(message: string, ...args: any[]): void {
    if (this.config.enableLogging) {
      console.log(`[WebSocketObserver] ${message}`, ...args);
    }
  }

  // =============================================================================
  //  STATUS & METRICS
  // =============================================================================

  getStatus(): {
    isActive: boolean;
    clientCount: number;
    agentId: string;
    config: WebSocketObserverConfig;
    } {
    return {
      isActive: this.subscription !== null,
      clientCount: this.clients.size,
      agentId: this.getAgentId(),
      config: this.config,
    };
  }

  getClientCount(): number {
    return this.clients.size;
  }

  dispose(): void {
    this.stop();
  }
}

// =============================================================================
// 🏭 FACTORY FUNCTIONS
// =============================================================================

/**
 * Creates a new WebSocketObserver instance.
 */
export function createWebSocketObserver(
  agentManager: AgentObservabilityManager,
  config?: WebSocketObserverConfig,
): WebSocketObserver {
  return new WebSocketObserver(agentManager, config);
}

/**
 * Sets up a WebSocketObserver and automatically starts it.
 */
export function setupWebSocketObserver(
  agentManager: AgentObservabilityManager,
  config?: WebSocketObserverConfig,
): WebSocketObserver {
  const observer = new WebSocketObserver(agentManager, config);
  observer.start();
  return observer;
}