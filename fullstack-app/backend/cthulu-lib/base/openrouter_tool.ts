import { DataStore } from './openrouter_memory';
import { Role } from './openrouter_agent_types';

// WebSocket broadcast function type
export type WebSocketBroadcast = (_eventType: string, _data: any) => void;

export interface ToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description: string;
  enum?: string[] | number[];
  required?: boolean;
  properties?: Record<string, ToolParameter>;
  items?: ToolParameter;
}

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: {
      type: 'object';
      properties: Record<string, ToolParameter>;
      required: string[];
    };
  };
}

export interface ToolCall {
  id: string;
  type: 'function';
  function: {
    name: string;
    arguments: string; // JSON string
  };
}

export interface ToolResult {
  tool_call_id: string;
  role: Role.TOOL;
  content: string;
}

export interface ToolExecutionContext {
  agentId?: string;
  memory?: any;
  dataStore?: DataStore;
  wsBroadcast?: WebSocketBroadcast;
}

export abstract class BaseTool {
  abstract name: string;
  abstract description: string;
  abstract parameters: Record<string, ToolParameter>;
  abstract requiredParameters: string[];

  /**
   * Execute the tool with validated parameters and optional context
   */
  abstract execute(_args: Record<string, any>, _context?: ToolExecutionContext): Promise<string>;

  /**
   * Helper method to broadcast WebSocket updates from tools
   */
  protected broadcastUpdate(context: ToolExecutionContext | undefined, eventType: string, data: any): void {
    console.log(`[DEBUG] ${this.name}: broadcastUpdate called with eventType: ${eventType}`);
    console.log(`[DEBUG] ${this.name}: context.wsBroadcast available:`, !!context?.wsBroadcast);

    if (context?.wsBroadcast) {
      try {
        context.wsBroadcast(eventType, {
          toolName: this.name,
          timestamp: new Date().toISOString(),
          ...data,
        });
        console.log(`[DEBUG] ${this.name}: Successfully called wsBroadcast`);
      } catch (error) {
        console.warn(`[DEBUG] ${this.name}: Failed to broadcast WebSocket update:`, error);
      }
    } else {
      console.log(`[DEBUG] ${this.name}: No wsBroadcast function available in context`);
    }
  }

  /**
   * Get the tool definition for OpenAI/OpenRouter
   */
  getDefinition(): ToolDefinition {
    return {
      type: 'function',
      function: {
        name: this.name,
        description: this.description,
        parameters: {
          type: 'object',
          properties: this.parameters,
          required: this.requiredParameters,
        },
      },
    };
  }

  /**
   * Validate and parse tool arguments
   */
  protected validateArgs(argsString: string): Record<string, any> {
    try {
      const args = JSON.parse(argsString);

      // Check required parameters
      for (const required of this.requiredParameters) {
        if (!(required in args)) {
          throw new Error(`Missing required parameter: ${required}`);
        }
      }

      // Basic type validation
      for (const [param, definition] of Object.entries(this.parameters)) {
        if (param in args) {
          const value = args[param];
          const expectedType = definition.type;

          if (expectedType === 'string' && typeof value !== 'string') {
            throw new Error(`Parameter ${param} must be a string`);
          }
          if (expectedType === 'number' && typeof value !== 'number') {
            throw new Error(`Parameter ${param} must be a number`);
          }
          if (expectedType === 'boolean' && typeof value !== 'boolean') {
            throw new Error(`Parameter ${param} must be a boolean`);
          }
          if (expectedType === 'array' && !Array.isArray(value)) {
            throw new Error(`Parameter ${param} must be an array`);
          }
          if (expectedType === 'object' && (typeof value !== 'object' || Array.isArray(value))) {
            throw new Error(`Parameter ${param} must be an object`);
          }

          // Check enum values with proper type handling
          if (definition.enum && definition.enum.length > 0) {
            const enumValues = definition.enum;
            const hasValue = enumValues.some(enumValue => enumValue === value);
            if (!hasValue) {
              throw new Error(`Parameter ${param} must be one of: ${enumValues.join(', ')}`);
            }
          }
        }
      }

      return args;
    } catch (error) {
      throw new Error(`Invalid tool arguments: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Execute the tool with argument validation and context
   */
  async run(argsString: string, context?: ToolExecutionContext): Promise<string> {
    try {
      const validatedArgs = this.validateArgs(argsString);
      return await this.execute(validatedArgs, context);
    } catch (error) {
      console.error(`Tool ${this.name} execution error:`, error);
      return `Error: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
}

// Example tool implementations

export class CalculatorTool extends BaseTool {
  name = 'calculator';
  description = 'Perform basic mathematical calculations';
  parameters = {
    expression: {
      type: 'string' as const,
      description: 'Mathematical expression to evaluate (e.g., "2 + 3 * 4")',
    },
  };
  requiredParameters = ['expression'];

  async execute(args: { expression: string }, _context?: ToolExecutionContext): Promise<string> {
    try {
      // Basic safety check - only allow numbers, operators, parentheses, and whitespace
      const safeExpression = args.expression.replace(/[^0-9+\-*/.() ]/g, '');

      if (safeExpression !== args.expression) {
        throw new Error('Invalid characters in mathematical expression');
      }

      // Use Function constructor for safe evaluation (limited scope)
      const result = new Function(`"use strict"; return (${safeExpression})`)();

      if (typeof result !== 'number' || !isFinite(result)) {
        throw new Error('Invalid mathematical expression');
      }

      return `The result of ${args.expression} is ${result}`;
    } catch (error) {
      throw new Error(`Calculation error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export class CurrentTimeTool extends BaseTool {
  name = 'get_current_time';
  description = 'Get the current date and time';
  parameters = {
    timezone: {
      type: 'string' as const,
      description: 'Timezone (e.g., "UTC", "America/New_York", "Europe/London")',
    },
    format: {
      type: 'string' as const,
      description: 'Time format preference',
      enum: ['iso', 'human', 'timestamp'],
    },
  };
  requiredParameters = [];

  async execute(args: { timezone?: string; format?: string }, _context?: ToolExecutionContext): Promise<string> {
    try {
      const now = new Date();
      const timezone = args.timezone || 'UTC';
      const format = args.format || 'human';

      let timeString: string;

      switch (format) {
        case 'iso':
          timeString = timezone === 'UTC'
            ? now.toISOString()
            : now.toLocaleString('en-US', { timeZone: timezone });
          break;
        case 'timestamp':
          timeString = now.getTime().toString();
          break;
        case 'human':
        default:
          timeString = timezone === 'UTC'
            ? now.toUTCString()
            : now.toLocaleString('en-US', {
              timeZone: timezone,
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });
          break;
      }

      return `Current time${timezone !== 'UTC' ? ` in ${timezone}` : ''}: ${timeString}`;
    } catch (error) {
      throw new Error(`Time retrieval error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export class WeatherTool extends BaseTool {
  name = 'get_weather';
  description = 'Get weather information for a location (mock implementation)';
  parameters = {
    location: {
      type: 'string' as const,
      description: 'City name or location to get weather for',
    },
    unit: {
      type: 'string' as const,
      description: 'Temperature unit',
      enum: ['celsius', 'fahrenheit'],
    },
  };
  requiredParameters = ['location'];

  async execute(args: { location: string; unit?: string }, _context?: ToolExecutionContext): Promise<string> {
    // Mock weather data - in real implementation, you'd call a weather API
    const mockWeatherData = {
      'new york': { temp: 22, condition: 'Partly cloudy', humidity: 65 },
      'london': { temp: 15, condition: 'Rainy', humidity: 80 },
      'tokyo': { temp: 28, condition: 'Sunny', humidity: 55 },
      'san francisco': { temp: 18, condition: 'Foggy', humidity: 70 },
    };

    const location = args.location.toLowerCase();
    const unit = args.unit || 'celsius';

    const weather = mockWeatherData[location as keyof typeof mockWeatherData] || {
      temp: Math.floor(Math.random() * 30) + 10,
      condition: 'Clear',
      humidity: Math.floor(Math.random() * 40) + 40,
    };

    let temp = weather.temp;
    if (unit === 'fahrenheit') {
      temp = Math.round((temp * 9/5) + 32);
    }

    return `Weather in ${args.location}: ${weather.condition}, ${temp}°${unit === 'fahrenheit' ? 'F' : 'C'}, Humidity: ${weather.humidity}%`;
  }
}

export class ToolManager {
  private tools: Map<string, BaseTool> = new Map();

  /**
   * Register a tool
   */
  registerTool(tool: BaseTool): void {
    this.tools.set(tool.name, tool);
  }

  /**
   * Get all tool definitions for OpenAI/OpenRouter
   */
  getToolDefinitions(): ToolDefinition[] {
    return Array.from(this.tools.values()).map(tool => tool.getDefinition());
  }

  /**
   * Execute a tool call with optional context
   */
  async executeTool(toolCall: ToolCall, context?: ToolExecutionContext): Promise<ToolResult> {
    const tool = this.tools.get(toolCall.function.name);

    if (!tool) {
      return {
        tool_call_id: toolCall.id,
        role: Role.TOOL,
        content: `Error: Tool '${toolCall.function.name}' not found`,
      };
    }

    const result = await tool.run(toolCall.function.arguments, context);

    return {
      tool_call_id: toolCall.id,
      role: Role.TOOL,
      content: result,
    };
  }

  /**
   * Execute multiple tool calls with optional context
   */
  async executeTools(toolCalls: ToolCall[], context?: ToolExecutionContext): Promise<ToolResult[]> {
    const results = await Promise.all(
      toolCalls.map(toolCall => this.executeTool(toolCall, context)),
    );

    return results;
  }

  /**
   * Get available tool names
   */
  getAvailableTools(): string[] {
    return Array.from(this.tools.keys());
  }

  /**
   * Check if a tool exists
   */
  hasTool(name: string): boolean {
    return this.tools.has(name);
  }
}

// =============================================================================
// 📦 DATASTORE-AWARE TOOLS
// =============================================================================

export class EmailProcessorTool extends BaseTool {
  name = 'process_email';
  description = 'Process email content and extract relevant information to update datastore';
  parameters = {
    email_content: {
      type: 'string' as const,
      description: 'The email content to process',
    },
    sender: {
      type: 'string' as const,
      description: 'Email sender address or name',
    },
    subject: {
      type: 'string' as const,
      description: 'Email subject line',
    },
    extract_fields: {
      type: 'array' as const,
      description: 'Fields to extract and update in datastore (e.g., ["email", "contact", "deadline"])',
      items: {
        type: 'string' as const,
        description: 'Field name to extract from the email content',
      },
    },
  };
  requiredParameters = ['email_content'];

  async execute(args: {
    email_content: string;
    sender?: string;
    subject?: string;
    extract_fields?: string[]
  }, context?: ToolExecutionContext): Promise<string> {
    try {
      const { email_content, sender, subject, extract_fields } = args;
      const dataStore = context?.dataStore;

      if (!dataStore) {
        return 'Warning: No datastore available. Email processed but no data updated.';
      }

      const updatedFields: string[] = [];

      // Extract email addresses
      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
      const emails = email_content.match(emailRegex) || [];

      if (emails.length > 0) {
        dataStore.set('lastEmail', emails[0]);
        dataStore.set('allEmails', emails);
        updatedFields.push('lastEmail', 'allEmails');
      }

      // Update sender if provided
      if (sender) {
        dataStore.set('lastSender', sender);
        updatedFields.push('lastSender');
      }

      // Update subject if provided
      if (subject) {
        dataStore.set('lastSubject', subject);
        updatedFields.push('lastSubject');
      }

      // Extract dates (various formats)
      const dateRegex = /\b(?:\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}[\/\-]\d{1,2}[\/\-]\d{1,2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4})\b/gi;
      const dates = email_content.match(dateRegex);
      if (dates && dates.length > 0) {
        dataStore.set('lastMentionedDate', dates[0]);
        updatedFields.push('lastMentionedDate');
      }

      // Extract phone numbers - Fixed to capture full format
      const phoneRegex = /(\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/g;
      const phones = email_content.match(phoneRegex);
      if (phones && phones.length > 0) {
        dataStore.set('lastPhoneNumber', phones[0]);
        updatedFields.push('lastPhoneNumber');
      }

      // Extract specific fields if requested
      if (extract_fields && extract_fields.length > 0) {
        for (const field of extract_fields) {
          // Simple keyword extraction
          const fieldRegex = new RegExp(`${field}:?\\s*([^\\n\\.;]+)`, 'i');
          const match = email_content.match(fieldRegex);
          if (match && match[1]) {
            dataStore.set(field, match[1].trim());
            updatedFields.push(field);
          }
        }
      }

      // Update email processing metadata
      dataStore.set('lastProcessedEmail', new Date().toISOString());
      dataStore.set('emailProcessCount', (dataStore.get('emailProcessCount') || 0) + 1);
      updatedFields.push('lastProcessedEmail', 'emailProcessCount');

      const summary = `Email processed successfully. Updated datastore fields: ${updatedFields.join(', ')}`;

      return summary + `\n\nExtracted:\n- Emails: ${emails.join(', ') || 'none'}\n- Dates: ${dates?.join(', ') || 'none'}\n- Phones: ${phones?.join(', ') || 'none'}`;

    } catch (error) {
      throw new Error(`Email processing error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export class DataStoreManagerTool extends BaseTool {
  name = 'manage_datastore';
  description = 'Read, update, or manage datastore values directly';
  parameters = {
    action: {
      type: 'string' as const,
      description: 'Action to perform',
      enum: ['get', 'set', 'update', 'delete', 'list', 'increment'],
    },
    key: {
      type: 'string' as const,
      description: 'Datastore key to operate on',
    },
    value: {
      type: 'string' as const,
      description: 'Value to set (for set/update actions)',
    },
    amount: {
      type: 'number' as const,
      description: 'Amount to increment (for increment action)',
    },
  };
  requiredParameters = ['action'];

  async execute(args: {
    action: string;
    key?: string;
    value?: string;
    amount?: number
  }, context?: ToolExecutionContext): Promise<string> {
    try {
      const { action, key, value, amount } = args;
      const dataStore = context?.dataStore;

      if (!dataStore) {
        return 'Error: No datastore available.';
      }

      switch (action) {
        case 'get': {
          if (!key) return 'Error: Key required for get action.';
          const getValue = dataStore.get(key);
          return `Value for key '${key}': ${getValue ?? 'undefined'}`;
        }

        case 'set':
          if (!key || value === undefined) return 'Error: Key and value required for set action.';
          dataStore.set(key, value);
          return `Set '${key}' to '${value}'`;

        case 'update': {
          if (!key || value === undefined) return 'Error: Key and value required for update action.';
          const oldValue = dataStore.get(key);
          dataStore.set(key, value);
          return `Updated '${key}' from '${oldValue}' to '${value}'`;
        }

        case 'delete': {
          if (!key) return 'Error: Key required for delete action.';
          const deleted = dataStore.delete(key);
          return deleted ? `Deleted key '${key}'` : `Key '${key}' not found`;
        }

        case 'list': {
          const allData = dataStore.getAll();
          const keys = Object.keys(allData);
          return `Datastore contains ${keys.length} keys: ${keys.join(', ')}\n\nData:\n${JSON.stringify(allData, null, 2)}`;
        }

        case 'increment': {
          if (!key) return 'Error: Key required for increment action.';
          const currentValue = dataStore.get(key) || 0;
          const incrementAmount = amount || 1;
          const newValue = Number(currentValue) + incrementAmount;
          dataStore.set(key, newValue);
          return `Incremented '${key}' by ${incrementAmount}: ${currentValue} → ${newValue}`;
        }

        default:
          return `Error: Unknown action '${action}'. Available actions: get, set, update, delete, list, increment`;
      }
    } catch (error) {
      throw new Error(`Datastore management error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export class ContactExtractorTool extends BaseTool {
  name = 'extract_contact_info';
  description = 'Extract and store contact information from text';
  parameters = {
    text: {
      type: 'string' as const,
      description: 'Text containing contact information',
    },
    contact_type: {
      type: 'string' as const,
      description: 'Type of contact',
      enum: ['lead', 'client', 'colleague', 'vendor', 'other'],
    },
    source: {
      type: 'string' as const,
      description: 'Source of the contact information (e.g., "email", "linkedin", "business_card")',
    },
  };
  requiredParameters = ['text'];

  async execute(args: {
    text: string;
    contact_type?: string;
    source?: string
  }, context?: ToolExecutionContext): Promise<string> {
    try {
      const { text, contact_type = 'other', source = 'unknown' } = args;
      const dataStore = context?.dataStore;

      if (!dataStore) {
        return 'Warning: No datastore available. Contact extracted but not stored.';
      }

      const extractedInfo: Record<string, any> = {
        type: contact_type,
        source: source,
        extractedAt: new Date().toISOString(),
      };

      // Extract name (simple pattern) - Simplified to be more reliable
      const nameRegex = /([A-Z][a-z]+ [A-Z][a-z]+)/;
      const nameMatch = text.match(nameRegex);
      if (nameMatch) {
        extractedInfo.name = nameMatch[1].trim();
      }

      // Extract email
      const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
      const emailMatch = text.match(emailRegex);
      if (emailMatch) {
        extractedInfo.email = emailMatch[0];
      }

      // Extract phone - Fixed to match EmailProcessorTool format
      const phoneRegex = /(\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}/;
      const phoneMatch = text.match(phoneRegex);
      if (phoneMatch) {
        extractedInfo.phone = phoneMatch[0];
      }

      // Extract company
      const companyRegex = /(?:company|organization|corp|inc|llc):?\s*([^,\n\r.;]+)/i;
      const companyMatch = text.match(companyRegex);
      if (companyMatch) {
        extractedInfo.company = companyMatch[1].trim();
      }

      // Extract title/position
      const titleRegex = /(?:title|position|role):?\s*([^,\n\r.;]+)/i;
      const titleMatch = text.match(titleRegex);
      if (titleMatch) {
        extractedInfo.title = titleMatch[1].trim();
      }

      // Store in datastore
      const contactKey = `contact_${Date.now()}`;
      dataStore.set(contactKey, extractedInfo);

      // Update contact counter
      const contactCount = (dataStore.get('totalContacts') || 0) + 1;
      dataStore.set('totalContacts', contactCount);

      // Store last contact reference
      dataStore.set('lastContact', contactKey);

      const summary = `Contact information extracted and stored as '${contactKey}'`;
      const details = Object.entries(extractedInfo)
        .map(([key, value]) => `- ${key}: ${value}`)
        .join('\n');

      return `${summary}\n\nExtracted info:\n${details}\n\nTotal contacts: ${contactCount}`;

    } catch (error) {
      throw new Error(`Contact extraction error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export class StateManagerTool extends BaseTool {
  name = 'manage_state';
  description = 'Manage workflow state and step progression in datastore';
  parameters = {
    action: {
      type: 'string' as const,
      description: 'State management action',
      enum: ['next_step', 'prev_step', 'set_state', 'get_state', 'reset', 'complete'],
    },
    new_state: {
      type: 'string' as const,
      description: 'New state name (for set_state action)',
    },
    step: {
      type: 'number' as const,
      description: 'Specific step number (optional)',
    },
    reason: {
      type: 'string' as const,
      description: 'Reason for state change (for logging)',
    },
  };
  requiredParameters = ['action'];

  async execute(args: {
    action: string;
    new_state?: string;
    step?: number;
    reason?: string
  }, context?: ToolExecutionContext): Promise<string> {
    try {
      const { action, new_state, step, reason } = args;
      const dataStore = context?.dataStore;

      if (!dataStore) {
        return 'Error: No datastore available for state management.';
      }

      const currentState = dataStore.get('state') || 'start';
      const currentStep = dataStore.get('step') || 0;
      const currentSuperStep = dataStore.get('superStep') || 0;

      switch (action) {
        case 'next_step': {
          const nextStep = currentStep + 1;
          dataStore.set('step', nextStep);
          const nextMessage = `Advanced to step ${nextStep} in state '${currentState}'`;
          if (reason) dataStore.set('lastStateChangeReason', reason);
          return nextMessage + (reason ? ` (${reason})` : '');
        }

        case 'prev_step': {
          const prevStep = Math.max(0, currentStep - 1);
          dataStore.set('step', prevStep);
          const prevMessage = `Moved back to step ${prevStep} in state '${currentState}'`;
          if (reason) dataStore.set('lastStateChangeReason', reason);
          return prevMessage + (reason ? ` (${reason})` : '');
        }

        case 'set_state': {
          if (!new_state) return 'Error: new_state required for set_state action.';
          const oldState = currentState;
          dataStore.set('state', new_state);
          dataStore.set('step', step || 0);
          if (reason) dataStore.set('lastStateChangeReason', reason);
          return `State changed: '${oldState}' → '${new_state}' (step ${step || 0})` + (reason ? ` - ${reason}` : '');
        }

        case 'get_state':
          return `Current state: '${currentState}' (step ${currentStep}/${currentSuperStep})`;

        case 'reset':
          dataStore.set('state', 'start');
          dataStore.set('step', 0);
          if (reason) dataStore.set('lastStateChangeReason', reason);
          return `State reset to 'start' (step 0)` + (reason ? ` - ${reason}` : '');

        case 'complete':
          dataStore.set('state', 'completed');
          dataStore.set('step', 0);
          dataStore.set('completedAt', new Date().toISOString());
          if (reason) dataStore.set('lastStateChangeReason', reason);
          return `Workflow completed` + (reason ? ` - ${reason}` : '');

        default:
          return `Error: Unknown action '${action}'. Available actions: next_step, prev_step, set_state, get_state, reset, complete`;
      }
    } catch (error) {
      throw new Error(`State management error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

// Export default tool manager with common tools and datastore-aware tools
export const defaultToolManager = new ToolManager();
defaultToolManager.registerTool(new CalculatorTool());
defaultToolManager.registerTool(new CurrentTimeTool());
defaultToolManager.registerTool(new WeatherTool());

// Register datastore-aware tools
defaultToolManager.registerTool(new EmailProcessorTool());
defaultToolManager.registerTool(new DataStoreManagerTool());
defaultToolManager.registerTool(new ContactExtractorTool());
defaultToolManager.registerTool(new StateManagerTool());