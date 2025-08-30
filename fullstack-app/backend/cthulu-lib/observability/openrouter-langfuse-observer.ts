import { Langfuse } from 'langfuse';

import { config } from '../shared/config';

// Simple logger implementation
const logger = {
  info: (message: string, ...args: any[]) => console.log(`[INFO] ${message}`, ...args),
  error: (message: string, ...args: any[]) => console.error(`[ERROR] ${message}`, ...args),
  debug: (message: string, ...args: any[]) => console.log(`[DEBUG] ${message}`, ...args),
  warn: (message: string, ...args: any[]) => console.warn(`[WARN] ${message}`, ...args),
};

// =============================================================================
// 🚀 OPENROUTER-SPECIFIC LANGFUSE OBSERVER
// =============================================================================

export interface OpenRouterLangfuseConfig {
  secretKey?: string;
  publicKey?: string;
  baseUrl?: string;
  environment?: string;
  enabled?: boolean;
  trackModelRouting?: boolean;
  trackCosts?: boolean;
  trackPerformance?: boolean;
  defaultTags?: string[];
}

export interface ModelMetrics {
  model: string;
  provider: string; // openai, anthropic, google, etc.
  latency: number;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  cost?: number;
  success: boolean;
  error?: string;
}

export interface RouteDecision {
  selectedModel: string;
  candidateModels: string[];
  decisionFactors: {
    cost?: number;
    performance?: number;
    availability?: boolean;
    capabilities?: string[];
  };
  timestamp: number;
}

export class OpenRouterLangfuseObserver {
  private langfuse: Langfuse | null = null;
  private config: OpenRouterLangfuseConfig;
  private isInitialized = false;

  // Model performance tracking
  private modelMetrics = new Map<string, ModelMetrics[]>();
  private activeTraces = new Map<string, any>();
  private activeGenerations = new Map<string, any>();

  // Cost tracking
  private modelCosts = new Map<string, { input: number; output: number }>();

  constructor(overrideConfig?: OpenRouterLangfuseConfig) {
    this.config = {
      secretKey: config.langfuse?.secretKey,
      publicKey: config.langfuse?.publicKey,
      baseUrl: config.langfuse?.host,
      environment: config.environment,
      enabled: true,
      trackModelRouting: true,
      trackCosts: true,
      trackPerformance: true,
      defaultTags: ['openrouter', 'multi-model', 'llm-routing'],
      ...overrideConfig,
    };

    this.initializeModelCosts();
    this.initialize();
  }

  // =============================================================================
  // 🔧 INITIALIZATION
  // =============================================================================

  private initialize(): void {
    if (!this.config.enabled) {
      logger.info('🚀 OpenRouter Langfuse Observer - Disabled via configuration');
      return;
    }

    if (!this.config.secretKey || !this.config.publicKey) {
      logger.warn('🚀 OpenRouter Langfuse Observer - Missing Langfuse credentials');
      return;
    }

    try {
      this.langfuse = new Langfuse({
        secretKey: this.config.secretKey,
        publicKey: this.config.publicKey,
        baseUrl: this.config.baseUrl,
        environment: this.config.environment,
      });

      this.isInitialized = true;
      logger.info('🚀 OpenRouter Langfuse Observer - Successfully initialized', {
        environment: this.config.environment,
        trackModelRouting: this.config.trackModelRouting,
        trackCosts: this.config.trackCosts,
        trackPerformance: this.config.trackPerformance,
      });

    } catch (error) {
      logger.error('🚀 OpenRouter Langfuse Observer - Failed to initialize:', error);
      this.langfuse = null;
      this.isInitialized = false;
    }
  }

  private initializeModelCosts(): void {
    // Initialize approximate costs per 1K tokens (in USD)
    // These should be updated regularly based on provider pricing
    this.modelCosts.set('openai/gpt-4', { input: 0.03, output: 0.06 });
    this.modelCosts.set('openai/gpt-4-turbo', { input: 0.01, output: 0.03 });
    this.modelCosts.set('openai/gpt-3.5-turbo', { input: 0.0005, output: 0.0015 });
    this.modelCosts.set('openai/o3', { input: 0.015, output: 0.06 });
    this.modelCosts.set('openai/o3-mini', { input: 0.003, output: 0.012 });
    this.modelCosts.set('anthropic/claude-3-opus', { input: 0.015, output: 0.075 });
    this.modelCosts.set('anthropic/claude-3-sonnet', { input: 0.003, output: 0.015 });
    this.modelCosts.set('google/gemini-pro', { input: 0.00025, output: 0.0005 });
    this.modelCosts.set('google/gemini-2.0-flash-exp', { input: 0.0001, output: 0.0003 });
    this.modelCosts.set('google/gemini-exp-1206', { input: 0.0002, output: 0.0006 });
    // Add more models as needed
  }

  // =============================================================================
  // 🎯 TRACE MANAGEMENT
  // =============================================================================

  /**
   * Start a new OpenRouter trace for tracking model selection and routing
   */
  startTrace(
    userId: string,
    orgId: string,
    requestId: string,
    metadata?: any,
  ): string {
    if (!this.isInitialized || !this.langfuse) {
      return requestId;
    }

    // Determine trace name based on the service/operation context
    let traceName = 'openrouter-request'; // default fallback

    // Priority order for trace naming:
    // 1. Explicit traceName in metadata
    // 2. Service-based naming from orgId
    // 3. Operation type from metadata
    if (metadata?.traceName) {
      traceName = metadata.traceName;
    } else if (orgId === 'research-service') {
      traceName = 'research-agent-request';
    } else if (orgId === 'lead-gen-service') {
      traceName = 'lead-gen-agent-request';
    } else if (orgId === 'personalization-service') {
      traceName = 'personalization-agent-request';
    } else if (orgId === 'qualification-service') {
      traceName = 'qualification-agent-request';
    } else if (metadata?.operationType) {
      traceName = `${metadata.operationType}-request`;
    } else if (metadata?.service) {
      traceName = `${metadata.service}-request`;
    }

    const trace = this.langfuse.trace({
      id: requestId,
      name: traceName,
      userId,
      sessionId: `${orgId}:${userId}`,
      metadata: {
        orgId,
        service: metadata?.service || orgId || 'openrouter',
        operationType: metadata?.operationType,
        timestamp: new Date().toISOString(),
        ...metadata,
      },
      tags: [
        ...this.config.defaultTags!,
        `org-${orgId}`,
        `user-${userId}`,
        `service-${metadata?.service || orgId}`,
        traceName,
      ],
    });

    this.activeTraces.set(requestId, trace);
    return requestId;
  }

  /**
   * Track model routing decision
   */
  trackRoutingDecision(
    traceId: string,
    decision: RouteDecision,
  ): void {
    if (!this.isInitialized || !this.langfuse) return;

    const trace = this.activeTraces.get(traceId);
    if (!trace) return;

    trace.event({
      name: 'model-routing-decision',
      metadata: {
        selectedModel: decision.selectedModel,
        candidateModels: decision.candidateModels,
        decisionFactors: decision.decisionFactors,
        timestamp: new Date(decision.timestamp).toISOString(),
      },
      input: {
        models: decision.candidateModels,
        factors: decision.decisionFactors,
      },
      output: {
        selected: decision.selectedModel,
      },
    });
  }

  // =============================================================================
  // 📊 GENERATION TRACKING
  // =============================================================================

  /**
   * Start tracking a model generation
   */
  startGeneration(
    traceId: string,
    generationId: string,
    model: string,
    input: any,
    metadata?: any,
  ): void {
    if (!this.isInitialized || !this.langfuse) return;

    const trace = this.activeTraces.get(traceId);
    if (!trace) return;

    const generation = trace.generation({
      id: generationId,
      name: `${model}-generation`,
      model,
      input,
      metadata: {
        modelProvider: this.getModelProvider(model),
        timestamp: new Date().toISOString(),
        ...metadata,
      },
    });

    this.activeGenerations.set(generationId, { generation, startTime: Date.now(), model });
  }

  /**
   * Complete a model generation with results
   */
  completeGeneration(
    generationId: string,
    output: any,
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    },
    error?: string,
  ): void {
    if (!this.isInitialized || !this.langfuse) return;

    const genData = this.activeGenerations.get(generationId);
    if (!genData) return;

    const { generation, startTime, model } = genData;
    const latency = Date.now() - startTime;

    // Calculate cost if usage provided
    let cost = 0;
    if (usage && this.config.trackCosts) {
      cost = this.calculateCost(model, usage.promptTokens, usage.completionTokens);
    }

    generation.end({
      output: error ? `Error: ${error}` : output,
      usage: usage ? {
        input: usage.promptTokens,
        output: usage.completionTokens,
        total: usage.totalTokens,
        unit: 'TOKENS',
      } : undefined,
      metadata: {
        latency,
        cost,
        success: !error,
        error,
      },
    });

    // Track metrics
    if (this.config.trackPerformance) {
      this.recordModelMetrics({
        model,
        provider: this.getModelProvider(model),
        latency,
        promptTokens: usage?.promptTokens,
        completionTokens: usage?.completionTokens,
        totalTokens: usage?.totalTokens,
        cost,
        success: !error,
        error,
      });
    }

    this.activeGenerations.delete(generationId);
  }

  // =============================================================================
  // 🔧 TOOL CALL TRACKING
  // =============================================================================

  /**
   * Track tool calls made during generation
   */
  trackToolCall(
    traceId: string,
    toolName: string,
    input: any,
    output: any,
    duration: number,
    success: boolean,
  ): void {
    if (!this.isInitialized || !this.langfuse) return;

    const trace = this.activeTraces.get(traceId);
    if (!trace) return;

    trace.span({
      name: `tool-${toolName}`,
      input,
      output,
      metadata: {
        toolName,
        duration,
        success,
        timestamp: new Date().toISOString(),
      },
    });
  }

  // =============================================================================
  // 💰 COST TRACKING
  // =============================================================================

  private calculateCost(model: string, promptTokens: number, completionTokens: number): number {
    const costs = this.modelCosts.get(model);
    if (!costs) return 0;

    const promptCost = (promptTokens / 1000) * costs.input;
    const completionCost = (completionTokens / 1000) * costs.output;

    return promptCost + completionCost;
  }

  /**
   * Get cost summary for a specific trace
   */
  getTraceCostSummary(_traceId: string): {
    totalCost: number;
    byModel: Record<string, number>;
  } {
    // This would aggregate costs from all generations in the trace
    // Implementation depends on how you want to track this
    return {
      totalCost: 0,
      byModel: {},
    };
  }

  // =============================================================================
  // 📈 PERFORMANCE METRICS
  // =============================================================================

  private recordModelMetrics(metrics: ModelMetrics): void {
    const modelMetrics = this.modelMetrics.get(metrics.model) || [];
    modelMetrics.push(metrics);

    // Keep only last 100 metrics per model
    if (modelMetrics.length > 100) {
      modelMetrics.shift();
    }

    this.modelMetrics.set(metrics.model, modelMetrics);
  }

  /**
   * Get aggregated performance metrics for a model
   */
  getModelPerformanceMetrics(model: string): {
    avgLatency: number;
    successRate: number;
    avgCost: number;
    totalRequests: number;
  } | null {
    const metrics = this.modelMetrics.get(model);
    if (!metrics || metrics.length === 0) return null;

    const successfulRequests = metrics.filter(m => m.success);
    const totalLatency = metrics.reduce((sum, m) => sum + m.latency, 0);
    const totalCost = metrics.reduce((sum, m) => sum + (m.cost || 0), 0);

    return {
      avgLatency: totalLatency / metrics.length,
      successRate: successfulRequests.length / metrics.length,
      avgCost: totalCost / metrics.length,
      totalRequests: metrics.length,
    };
  }

  /**
   * Get performance comparison across all models
   */
  getAllModelPerformanceMetrics(): Record<string, ReturnType<typeof this.getModelPerformanceMetrics>> {
    const results: Record<string, any> = {};

    for (const [model] of this.modelMetrics) {
      const metrics = this.getModelPerformanceMetrics(model);
      if (metrics) {
        results[model] = metrics;
      }
    }

    return results;
  }

  // =============================================================================
  // 🛠️ UTILITIES
  // =============================================================================

  private getModelProvider(model: string): string {
    if (model.startsWith('openai/')) return 'openai';
    if (model.startsWith('anthropic/')) return 'anthropic';
    if (model.startsWith('google/')) return 'google';
    if (model.startsWith('meta/')) return 'meta';
    if (model.startsWith('mistral/')) return 'mistral';
    return 'unknown';
  }

  /**
   * Complete a trace
   */
  completeTrace(
    traceId: string,
    output?: any,
    metadata?: any,
  ): void {
    if (!this.isInitialized || !this.langfuse) return;

    const trace = this.activeTraces.get(traceId);
    if (!trace) return;

    trace.update({
      output,
      metadata: {
        completedAt: new Date().toISOString(),
        ...metadata,
      },
    });

    this.activeTraces.delete(traceId);
  }

  /**
   * Flush all pending events to Langfuse
   */
  async flush(): Promise<void> {
    if (!this.langfuse) return;

    try {
      await this.langfuse.flushAsync();
      logger.debug('🚀 OpenRouter Langfuse Observer - Flushed events');
    } catch (error) {
      logger.error('🚀 OpenRouter Langfuse Observer - Failed to flush:', error);
    }
  }

  /**
   * Check if observer is active
   */
  isActive(): boolean {
    return this.isInitialized && this.langfuse !== null;
  }

  /**
   * Get current stats
   */
  getStats(): {
    isActive: boolean;
    activeTraces: number;
    activeGenerations: number;
    trackedModels: string[];
    performanceMetrics: any;
    } {
    return {
      isActive: this.isActive(),
      activeTraces: this.activeTraces.size,
      activeGenerations: this.activeGenerations.size,
      trackedModels: Array.from(this.modelMetrics.keys()),
      performanceMetrics: this.getAllModelPerformanceMetrics(),
    };
  }

  /**
   * Destroy the observer
   */
  async destroy(): Promise<void> {
    // Final flush
    await this.flush();

    // Clear all active traces and generations
    this.activeTraces.clear();
    this.activeGenerations.clear();
    this.modelMetrics.clear();

    // Shutdown Langfuse
    if (this.langfuse) {
      await this.langfuse.shutdownAsync();
      this.langfuse = null;
    }

    this.isInitialized = false;
    logger.info('🚀 OpenRouter Langfuse Observer - Destroyed');
  }
}

// =============================================================================
// 🚀 SINGLETON INSTANCE
// =============================================================================

export const openRouterLangfuseObserver = new OpenRouterLangfuseObserver();

export default openRouterLangfuseObserver;