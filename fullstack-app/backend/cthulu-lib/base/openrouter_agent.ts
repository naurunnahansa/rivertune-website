import OpenAI from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';
import { ChatCompletionCreateParamsBase } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { Subject, Observable } from 'rxjs';

import { config } from '../shared/config';
import { LLMClient } from './llm_client';
import {
  OpenRouterModel,
  AgentMessage,
  StructuredResponse,
  AgentConfig,
  RunOptions,
  Role,
} from './openrouter_agent_types';
import {
  validateStructuredSchema,
  makeSchemaOpenAICompatible,
  isOpenAICompatibleSchema,
  getMaxTokensForModel,
} from './openrouter_agent_utils';
import { ConversationMemory } from './openrouter_memory';
import { ToolManager, defaultToolManager, ToolCall, ToolResult, ToolExecutionContext } from './openrouter_tool';

// Simple event interface for observability
export interface AgentEvent {
  type: 'request_started' | 'tool_execution' | 'tool_result' | 'model_response' | 'streaming_chunk' | 'streaming_tool_call' | 'streaming_tool_result' | 'request_completed' | 'error';
  timestamp: string;
  data?: any;
  agentId: string;
}

export class Agent {
  private config: AgentConfig;
  private memory: ConversationMemory | undefined;
  private toolManager: ToolManager;
  private llm: LLMClient;
  private agentId: string;
  private eventSubject: Subject<AgentEvent>;
  private _events: AgentEvent[] = [];
  
  // Public observable for external subscriptions
  public readonly events$: Observable<AgentEvent>;

  constructor(
    configOrApiKey?: string | AgentConfig,
    memory?: ConversationMemory,
    toolManager?: ToolManager,
  ) {
    // Handle different constructor signatures
    if (typeof configOrApiKey === 'string') {
      this.config = { apiKey: configOrApiKey } as AgentConfig;
    } else {
      this.config = configOrApiKey || {};
    }

    this.memory = memory;
    this.toolManager = toolManager || defaultToolManager;

    // Generate unique agent ID
    this.agentId = `agent-${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;

    // Initialize event system
    this.eventSubject = new Subject<AgentEvent>();
    this.events$ = this.eventSubject.asObservable();

    this.llm = new LLMClient({
      openaiKey: this.config.apiKey || config.apiKeys.openai,
      openrouterKey: this.config.apiKey || config.apiKeys.openRouter,
    });
  }

  // Simple event emission helper
  private emit(type: AgentEvent['type'], data?: any): void {
    const event: AgentEvent = {
      type,
      timestamp: new Date().toISOString(),
      data,
      agentId: this.agentId
    };
    
    // Emit to observable stream
    this.eventSubject.next(event);
    
    // Add to events array for direct access
    this._events.push(event);
  }

  async completeIteration(
    messages: AgentMessage[],
    schema?: z.ZodType,
    options?: any,
  ): Promise<OpenAI.Chat.Completions.ChatCompletion> {
    
    try {
      const modelName = this.config.model || OpenRouterModel.Gemini2dot5FlashLite;
      const maxTokensValue = this.config.max_tokens || getMaxTokensForModel(modelName);
      
      let finalSchema = schema;
      if (schema) { 
        validateStructuredSchema(schema);
        
        // Auto-transform schema for OpenAI compatibility
        const isOpenAIModel = modelName.toString().includes('openai/') || modelName.toString().includes('gpt');
        
        if (isOpenAIModel && !isOpenAICompatibleSchema(schema)) {
          console.log('🔄 Auto-transforming schema for OpenAI compatibility');
          finalSchema = makeSchemaOpenAICompatible(schema);
        }
      }

      // Convert AgentMessage[] to OpenAI format
      const openAIMessages = messages.map(msg => {
        const baseMsg: any = {
          role: msg.role,
          content: msg.content || '',
        };
        
        if (msg.tool_calls) {
          baseMsg.tool_calls = msg.tool_calls;
        }
        
        if (msg.tool_call_id) {
          baseMsg.tool_call_id = msg.tool_call_id;
        }
        
        return baseMsg;
      });

      // Build request options
      let requestOptions: ChatCompletionCreateParamsBase = {
        model: modelName,
        messages: openAIMessages,
        temperature: this.config.temperature || 0.7,
        top_p: this.config.top_p || 0.9,
        stream: false,
        response_format: finalSchema ? zodResponseFormat(finalSchema, 'structured_response') as any : { type: 'text' },
        ...(this.config.tools && this.config.tools.length > 0 && {
          tools: this.config.tools,
          tool_choice: this.config.tool_choice || 'auto',
        }),
        ...options,
      };

      // Use the correct token parameter based on model
      if (this.llm.requiresMaxCompletionTokens(modelName)) {
        (requestOptions as any).max_completion_tokens = maxTokensValue;
      } else {
        requestOptions.max_tokens = maxTokensValue;
      }

      // Apply o3 model parameter restrictions
      requestOptions = this.llm.getO3CompatibleParams(requestOptions, modelName);

      console.log('OpenRouter completion request:', {
        model: modelName,
        messageCount: openAIMessages.length,
        hasTools: !!(requestOptions.tools && requestOptions.tools.length > 0),
        hasSchema: !!finalSchema,
        schemaTransformed: schema !== finalSchema,
      });

      const response = await this.llm.chatCompletion(requestOptions) as OpenAI.Chat.Completions.ChatCompletion;

      // Emit model response event with detailed information
      this.emit('model_response', { model: response.model, usage: response.usage, choices: response.choices.length, finishReason: response.choices[0]?.finish_reason, hasToolCalls: !!(response.choices[0]?.message?.tool_calls && response.choices[0].message.tool_calls.length > 0), toolCallCount: response.choices[0]?.message?.tool_calls?.length || 0, responseId: response.id, created: response.created });

      return response;
    } catch (error) {
      console.error('OpenRouter completion error:', error);
      throw new Error(`OpenRouter completion failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async complete(messages: AgentMessage[]): Promise<AgentMessage[]> {
    const chatCompletion = await this.completeIteration(messages);
    const assistantMsg = chatCompletion.choices[0].message;

    // Check if function calling occurred
    if (assistantMsg.tool_calls && assistantMsg.tool_calls.length > 0) {
      const toolResults = await this.executeToolCalls(assistantMsg.tool_calls as ToolCall[]);
      
      // Add assistant message with tool calls
      const newMessages: AgentMessage[] = [
        ...messages,
        {
          role: Role.ASSISTANT,
          content: assistantMsg.content || '',
          tool_calls: assistantMsg.tool_calls as ToolCall[],
        },
      ];

      // Add tool results
      toolResults.forEach(result => {
        newMessages.push({
          role: Role.TOOL,
          content: result.content,
          tool_call_id: result.tool_call_id,
        });
      });

      // Do another completion with tool results
      const finalCompletion = await this.completeIteration(newMessages);
      const finalMsg = finalCompletion.choices[0].message;

      return [
        ...newMessages,
        {
          role: Role.ASSISTANT,
          content: finalMsg.content || '',
          tool_calls: finalMsg.tool_calls as ToolCall[] | undefined,
        },
      ];
    }

    // Return array with just the assistant message
    return [{
      role: Role.ASSISTANT,
      content: assistantMsg.content || '',
      tool_calls: assistantMsg.tool_calls as ToolCall[] | undefined,
    }];
  }

  async executeToolCalls(toolCalls: ToolCall[]): Promise<ToolResult[]> {
    this.emit('tool_execution', { toolCount: toolCalls.length, toolCalls: toolCalls.map(t => ({ id: t.id, name: t.function.name, arguments: t.function.arguments })) });
    
    const results: ToolResult[] = [];
    
    for (const toolCall of toolCalls) {
      let result: any;
      const startTime = Date.now();
      
      try {
        const context: ToolExecutionContext = {
          memory: this.memory,
          dataStore: this.memory?.getDataStore(),
        };
        
        result = await this.toolManager.executeTool(
          toolCall,
          context,
        );
        
        const executionTime = Date.now() - startTime;
        
        this.emit('tool_result', { toolCallId: toolCall.id, toolName: toolCall.function.name, arguments: toolCall.function.arguments, result: result, executionTimeMs: executionTime, success: true });
        
      } catch (error) {
        const executionTime = Date.now() - startTime;
        console.error('Tool execution error:', error);
        result = { error: `Tool execution failed: ${error instanceof Error ? error.message : String(error)}` };
        
        this.emit('tool_result', { toolCallId: toolCall.id, toolName: toolCall.function.name, arguments: toolCall.function.arguments, error: error instanceof Error ? error.message : String(error), executionTimeMs: executionTime, success: false });
      }
      
      results.push({
        tool_call_id: toolCall.id,
        role: Role.TOOL,
        content: typeof result === 'string' ? result : JSON.stringify(result),
      });
    }
    
    return results;
  }

  /**
   * Stream a completion from the agent with real-time token streaming.
   */
  async* stream(
    message: string,
    options?: RunOptions,
  ): AsyncGenerator<string, string, unknown> {
    let targetMemory = options?.memory || this.memory;
    
    this.emit('request_started', { message, isStream: true, hasSchema: false, model: this.config.model || OpenRouterModel.Gemini2dot5FlashLite, temperature: this.config.temperature || 0.7, hasTools: !!(this.config.tools && this.config.tools.length > 0), toolCount: this.config.tools?.length || 0, hasMemory: !!targetMemory, messageCount: targetMemory?.getAgentMessages().length || 0, useTools: options?.useTools !== false });
    if (!targetMemory) {
      targetMemory = new ConversationMemory();
      this.memory = targetMemory;
    }

    targetMemory.addHumanMessage(message);

    const originalTools = this.config.tools;
    if (options?.useTools === false) {
      this.config.tools = [];
    }

    try {
      const modelName = this.config.model || OpenRouterModel.Gemini2dot5FlashLite;
      const maxTokensValue = this.config.max_tokens || getMaxTokensForModel(modelName);

      // Convert messages to OpenAI format
      const openAIMessages = targetMemory.getAgentMessages().map(msg => {
        const baseMsg: any = {
          role: msg.role,
          content: msg.content || '',
        };
        
        if (msg.tool_calls) {
          baseMsg.tool_calls = msg.tool_calls;
        }
        
        if (msg.tool_call_id) {
          baseMsg.tool_call_id = msg.tool_call_id;
        }
        
        return baseMsg;
      });

      // Build streaming request options
      let requestOptions: ChatCompletionCreateParamsBase = {
        model: modelName,
        messages: openAIMessages,
        temperature: this.config.temperature || 0.7,
        top_p: this.config.top_p || 0.9,
        stream: true, // Enable streaming
        ...(this.config.tools && this.config.tools.length > 0 && {
          tools: this.config.tools,
          tool_choice: this.config.tool_choice || 'auto',
        }),
        ...options,
      };

      // Use the correct token parameter based on model
      if (this.llm.requiresMaxCompletionTokens(modelName)) {
        (requestOptions as any).max_completion_tokens = maxTokensValue;
      } else {
        requestOptions.max_tokens = maxTokensValue;
      }

      // Apply o3 model parameter restrictions
      requestOptions = this.llm.getO3CompatibleParams(requestOptions, modelName);

      const streamResponse = await this.llm.chatCompletion(requestOptions);
      const stream = streamResponse as AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>;

      let fullContent = '';
      let toolCalls: any[] = [];
      let currentToolCall: any = null;
      let toolCallIndex = 0;
      
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta;
        
        // Handle streaming content
        if (delta?.content) {
          fullContent += delta.content;
          this.emit('streaming_chunk', { chunk: delta.content, totalLength: fullContent.length, type: 'content' });
          yield delta.content;
        }
        
        // Handle streaming tool calls
        if (delta?.tool_calls) {
          for (const toolCallDelta of delta.tool_calls) {
            const index = toolCallDelta.index;
            
            // Initialize tool call if it doesn't exist
            if (!toolCalls[index]) {
              toolCalls[index] = {
                id: toolCallDelta.id || '',
                type: toolCallDelta.type || 'function',
                function: {
                  name: toolCallDelta.function?.name || '',
                  arguments: toolCallDelta.function?.arguments || ''
                }
              };
              this.emit('streaming_chunk', { chunk: `[TOOL_CALL_START:${toolCallDelta.function?.name || 'unknown'}]`, type: 'tool_call_start' });
              this.emit('streaming_tool_call', { toolName: toolCallDelta.function?.name, toolId: toolCallDelta.id, stage: 'started' });
              yield `\n🔧 Calling ${toolCallDelta.function?.name || 'tool'}...`;
            } else {
              // Accumulate tool call data
              if (toolCallDelta.id) toolCalls[index].id += toolCallDelta.id;
              if (toolCallDelta.function?.name) toolCalls[index].function.name += toolCallDelta.function.name;
              if (toolCallDelta.function?.arguments) {
                toolCalls[index].function.arguments += toolCallDelta.function.arguments;
                this.emit('streaming_chunk', { chunk: toolCallDelta.function.arguments, type: 'tool_arguments' });
              }
            }
          }
        }
        
        // Check if we have complete tool calls and the stream has finished tool calls
        if (chunk.choices[0]?.finish_reason === 'tool_calls' && toolCalls.length > 0) {
          this.emit('streaming_chunk', { chunk: '\n🔧 Executing tools...', type: 'tool_execution_start' });
          yield '\n🔧 Executing tools...';
          
          // Execute tool calls
          const toolResults = await this.executeToolCalls(toolCalls);
          
          // Add assistant message with tool calls to memory
          targetMemory.addMessage({
            role: Role.ASSISTANT,
            content: fullContent,
            tool_calls: toolCalls as ToolCall[]
          });
          
          // Add tool results to memory
          toolResults.forEach(result => {
            targetMemory.addMessage({
              role: Role.TOOL,
              content: result.content,
              tool_call_id: result.tool_call_id
            });
          });
          
          // Stream tool results
          for (const result of toolResults) {
            const resultText = `\n✅ Tool result: ${result.content}`;
            this.emit('streaming_chunk', { chunk: resultText, type: 'tool_result' });
            this.emit('streaming_tool_result', { toolCallId: result.tool_call_id, result: result.content, success: true });
            yield resultText;
          }
          
          // Continue with another streaming request for the final response
          yield '\n🤖 Generating final response...';
          
          const finalRequestOptions = {
            ...requestOptions,
            messages: targetMemory.getAgentMessages().map(msg => ({
              role: msg.role,
              content: msg.content || '',
              ...(msg.tool_calls && { tool_calls: msg.tool_calls }),
              ...(msg.tool_call_id && { tool_call_id: msg.tool_call_id })
            }))
          };
          
          const finalStreamResponse = await this.llm.chatCompletion(finalRequestOptions);
          const finalStream = finalStreamResponse as AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>;
          
          let finalContent = '';
          for await (const finalChunk of finalStream) {
            const finalDelta = finalChunk.choices[0]?.delta;
            if (finalDelta?.content) {
              finalContent += finalDelta.content;
              this.emit('streaming_chunk', { chunk: finalDelta.content, totalLength: fullContent.length + finalContent.length, type: 'final_content' });
              yield finalDelta.content;
            }
          }
          
          fullContent += finalContent;
          targetMemory.addAssistantMessage(finalContent);
          break;
        }
      }

      // Store the complete response in memory (if no tool calls were made)
      if (toolCalls.length === 0) {
        targetMemory.addAssistantMessage(fullContent);
      }
      
      this.emit('request_completed', { type: 'stream', contentLength: fullContent.length, content: fullContent, model: this.config.model || OpenRouterModel.Gemini2dot5FlashLite, hadToolCalls: toolCalls.length > 0, toolCallCount: toolCalls.length });

      return fullContent;
    } catch (error) {
      this.emit('error', { message: error instanceof Error ? error.message : String(error), context: 'streaming' });
      console.error('Streaming error:', error);
      throw new Error(`Streaming failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      // Restore original tools configuration
      if (options?.useTools === false) {
        this.config.tools = originalTools;
      }
    }
  }

  async run<T>(
    message: string,
    schemaOrOptions?: z.ZodType<T> | RunOptions,
    maybeOptions?: RunOptions,
  ): Promise<string | StructuredResponse<T> | AsyncGenerator<string, string, unknown>> {
    const isSchema = schemaOrOptions && typeof (schemaOrOptions as any)?.safeParse === 'function';
    const schema = (isSchema ? schemaOrOptions : undefined) as z.ZodType<T> | undefined;
    const options = (isSchema ? maybeOptions : schemaOrOptions) as RunOptions | undefined;

    let targetMemory = options?.memory || this.memory;

    // Emit request started event
    this.emit('request_started', { message, hasSchema: !!schema, isStream: !!options?.stream, model: this.config.model || OpenRouterModel.Gemini2dot5FlashLite, temperature: this.config.temperature || 0.7, hasTools: !!(this.config.tools && this.config.tools.length > 0), toolCount: this.config.tools?.length || 0, hasMemory: !!targetMemory, messageCount: targetMemory?.getAgentMessages().length || 0, useTools: options?.useTools !== false });

    // Check if streaming is requested
    if (options?.stream && !schema) {
      // Return the async generator for streaming
      return this.stream(message, options);
    }
    if (!targetMemory) {
      targetMemory = new ConversationMemory();
      this.memory = targetMemory;
    }

    targetMemory.addHumanMessage(message);

    const originalTools = this.config.tools;
    if (options?.useTools === false) {
      // Temporarily disable tools for this run
      this.config.tools = [];
    }

    try {
      if (schema) {
        validateStructuredSchema(schema);
        
        // Use the same schema transformation logic as in completeIteration
        const modelName = this.config.model || OpenRouterModel.Gemini2dot5FlashLite;
        const isOpenAIModel = modelName.toString().includes('openai/') || modelName.toString().includes('gpt');
        
        let finalSchema = schema;
        if (isOpenAIModel && !isOpenAICompatibleSchema(schema)) {
          finalSchema = makeSchemaOpenAICompatible(schema);
        }

        const chatCompletion = await this.completeIteration(
          targetMemory.getAgentMessages(),
          schema, // Keep using original schema for API call since completeIteration handles transformation
          options as any,
        );

        const assistantMsg = chatCompletion.choices[0].message;
        const content = assistantMsg?.content || '';

        const parsed = finalSchema.parse(JSON.parse(content)); // Use transformed schema for parsing

        // Persist assistant response in memory
        targetMemory.addAssistantMessage(content, (assistantMsg as any)?.tool_calls);

        const structuredResponse: StructuredResponse<T> = {
          content: content,
          parsed_output: parsed,
          model: chatCompletion.model,
          usage: chatCompletion.usage as any,
        };

        this.emit('request_completed', { type: 'structured', hasContent: !!structuredResponse.content, model: chatCompletion.model, usage: chatCompletion.usage, contentLength: structuredResponse.content?.length || 0, parsedOutput: structuredResponse.parsed_output });
        return structuredResponse;
      }

      const responseMessages = await this.complete(targetMemory.getAgentMessages());

      // Grab the last assistant message from the response array
      const assistantMsg = [...responseMessages].reverse().find(m => m.role === 'assistant');
      const content = assistantMsg?.content || '';

      // Persist assistant message in memory
      if (assistantMsg) {
        targetMemory.addAssistantMessage(content, assistantMsg.tool_calls);
      }

      this.emit('request_completed', { type: 'text', contentLength: content.length, content: content, hasToolCalls: !!(assistantMsg?.tool_calls && assistantMsg.tool_calls.length > 0), toolCallCount: assistantMsg?.tool_calls?.length || 0, responseMessageCount: responseMessages.length });
      return content;
    } catch (error) {
      this.emit('error', { message: error instanceof Error ? error.message : String(error) });
      console.error('Error in run:', error);
      throw error;
    } finally {
      // Restore original tools configuration
      if (options?.useTools === false) {
        this.config.tools = originalTools;
      }
    }
  }

  updateConfig(config: Partial<AgentConfig>) {
    this.config = { ...this.config, ...config };
  }

  updateModel(model: OpenRouterModel) {
    this.config.model = model;
  }

  updateApiKey(apiKey: string) {
    this.config.apiKey = apiKey;
  }

  setMemory(memory: ConversationMemory) {
    this.memory = memory;
  }

  clearMemory() {
    if (this.memory) {
      this.memory.clear();
    }
  }

  resetMemory() {
    if (this.memory) {
      this.memory = new ConversationMemory();
    }
  }

  addMessage(message: AgentMessage) {
    if (this.memory) {
      this.memory.addMessage(message);
    }
  }

  getMessages(): AgentMessage[] {
    if (this.memory) {
      const messages = this.memory.getAgentMessages();
      return messages;
    }
    return [];
  }

  getAgentId(): string {
    return this.agentId;
  }

  // Public getter for events array
  get events(): AgentEvent[] {
    return [...this._events]; // Return a copy to prevent external modification
  }

}