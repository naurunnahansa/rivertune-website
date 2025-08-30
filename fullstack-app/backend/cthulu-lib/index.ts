import 'dotenv/config';
import { config } from 'dotenv';
config({ path: './.env' });
import { 
  Agent,
  OpenRouterModel,
  ConversationMemory,
  ToolManager,
  z
} from './base/index';

// Example 1: Basic Agent Usage
async function basicExample() {
  console.log('🚀 Example 1: Basic Agent Usage\n');
  
  const agent = new Agent({
    model: OpenRouterModel.Gemini2dot5FlashLite,
    apiKey: process.env.OPENROUTER_API_KEY,
    temperature: 0.7,
  } as any);

  try {
    const response = await agent.run(
      'What are the key benefits of using TypeScript for large-scale applications?'
    );
    console.log('Agent Response:', response);
  } catch (error) {
    console.error('Error in basic example:', error);
  }
  console.log('\n---\n');
}

// Example 2: Conversation with Memory
async function conversationExample() {
  console.log('💬 Example 2: Conversation with Memory\n');
  
  const memory = new ConversationMemory();
  const agent = new Agent({
    model: OpenRouterModel.Gemini2dot5FlashLite,
    apiKey: process.env.OPENROUTER_API_KEY,
    memory: memory,
  } as any);

  // First message
  await agent.run('My name is Alice and I love programming.');
  
  // Second message - agent should remember the name
  try {
    const response = await agent.run('What is my name and what do I love?');
    console.log('Agent Response:', response);
  } catch (error) {
    console.error('Error in conversation example:', error);
  }
  console.log('\n---\n');
}

// Example 3: Structured Output
async function structuredOutputExample() {
  console.log('📋 Example 3: Structured Output\n');
  
  const agent = new Agent({
    model: OpenRouterModel.GPT4oMini,
    apiKey: process.env.OPENAI_API_KEY,
  } as any);

  const UserSchema = z.object({
    name: z.string().describe('Full name of the user'),
    age: z.number().describe('Age in years'),
    skills: z.array(z.string()).describe('List of programming skills'),
    experience: z.object({
      years: z.number().describe('Years of experience'),
      level: z.enum(['junior', 'mid', 'senior']).describe('Experience level'),
    }),
  });

  try {
    const response = await agent.run(
      'Extract user information from: John Doe is a 28-year-old developer with 5 years of experience in TypeScript, React, and Node.js. He is considered a mid-level developer.',
      UserSchema
    );
    console.log('Structured Response:', typeof response === 'object' ? JSON.stringify(response, null, 2) : response);
  } catch (error) {
    console.error('Error in structured output example:', error);
  }
  console.log('\n---\n');
}

// Example 4: Using Tools
async function toolsExample() {
  console.log('🔧 Example 4: Using Tools\n');
  
  // Create a simple calculator tool by extending BaseTool
  class CalculatorTool extends (await import('./base/openrouter_tool.js')).BaseTool {
    name = 'calculator';
    description = 'Performs basic arithmetic operations';
    parameters = {
      operation: {
        type: 'string' as const,
        description: 'The operation to perform',
        enum: ['add', 'subtract', 'multiply', 'divide'],
      },
      a: {
        type: 'number' as const,
        description: 'First number',
      },
      b: {
        type: 'number' as const,
        description: 'Second number',
      },
    };
    requiredParameters = ['operation', 'a', 'b'];
    
    async execute(args: Record<string, any>) {
      const { operation, a, b } = args;
      switch (operation) {
        case 'add': return JSON.stringify({ result: a + b });
        case 'subtract': return JSON.stringify({ result: a - b });
        case 'multiply': return JSON.stringify({ result: a * b });
        case 'divide': return JSON.stringify({ result: a / b });
        default: throw new Error('Invalid operation');
      }
    }
  }

  const toolManager = new ToolManager();
  const calculatorTool = new CalculatorTool();
  toolManager.registerTool(calculatorTool);

  const agent = new Agent({
    model: OpenRouterModel.Gemini2dot5FlashLite,
    apiKey: process.env.OPENROUTER_API_KEY,
    tools: [calculatorTool.getDefinition()],
  } as any, undefined, toolManager);

  try {
    const response = await agent.run(
      'What is 42 multiplied by 17? Please use the calculator tool.'
    );
    
    // Now we can access events as both an observable stream and a regular array!
    console.log('\n📊 Enhanced Event Analysis:');
    console.log('Total events captured:', agent.events.length);
    
    // Show detailed breakdown of events
    agent.events.forEach((event, index) => {
      if (event.type === 'request_started') {
        console.log(`${index + 1}. REQUEST_STARTED: Model=${event.data.model}, Temp=${event.data.temperature}, Tools=${event.data.hasTools}(${event.data.toolCount}), Msg="${event.data.message.substring(0, 40)}..."`);
      } else if (event.type === 'model_response') {
        console.log(`${index + 1}. MODEL_RESPONSE: Model=${event.data.model}, Reason=${event.data.finishReason}, ToolCalls=${event.data.toolCallCount}, Usage=${JSON.stringify(event.data.usage)}`);
      } else if (event.type === 'tool_execution') {
        console.log(`${index + 1}. TOOL_EXECUTION: Count=${event.data.toolCount}, Tools=[${event.data.toolCalls.map((t: any) => `${t.name}(${t.arguments})`).join(', ')}]`);
      } else if (event.type === 'tool_result') {
        console.log(`${index + 1}. TOOL_RESULT: Tool=${event.data.toolName}, Success=${event.data.success}, Time=${event.data.executionTimeMs}ms, Result=${JSON.stringify(event.data.result)}`);
      } else if (event.type === 'streaming_tool_call') {
        console.log(`${index + 1}. STREAMING_TOOL_CALL: Tool=${event.data.toolName}, Stage=${event.data.stage}, ID=${event.data.toolId}`);
      } else if (event.type === 'streaming_tool_result') {
        console.log(`${index + 1}. STREAMING_TOOL_RESULT: ID=${event.data.toolCallId}, Success=${event.data.success}, Result=${JSON.stringify(event.data.result).substring(0, 50)}...`);
      } else if (event.type === 'request_completed') {
        console.log(`${index + 1}. REQUEST_COMPLETED: Type=${event.data.type}, ContentLen=${event.data.contentLength}, Response="${event.data.content}"`);
      }
    });

    console.log('Agent Response:', response);
  } catch (error) {
    console.error('Error in tools example:', error);
  }
  console.log('\n---\n');
}

// Example 5: Streaming Response
async function streamingExample() {
  console.log('🌊 Example 5: Streaming Response\n');
  
  const agent = new Agent({
    model: OpenRouterModel.Gemini2dot5FlashLite,
    apiKey: process.env.OPENROUTER_API_KEY,
  } as any);

  console.log('Streaming response:');
  
  try {
    const response = await agent.run(
      'Write a short poem about TypeScript and coding.',
      { stream: true }
    );
    
    // Handle the streaming response
    if (response && typeof response === 'object' && Symbol.asyncIterator in response) {
      for await (const chunk of response as AsyncGenerator<string>) {
        process.stdout.write(chunk);
      }
    } else {
      console.log('Non-streaming response:', response);
    }
  } catch (error) {
    console.error('Error in streaming example:', error);
  }
  
  console.log('\n\n---\n');
}

// Example 6: Multi-Model Usage
async function multiModelExample() {
  console.log('🤖 Example 6: Multi-Model Usage\n');
  
  const models = [
    { model: OpenRouterModel.Gemini2dot5FlashLite, name: 'Gemini 2.5 Flash Lite' },
    { model: OpenRouterModel.GPT4oMini, name: 'GPT-4o Mini' },
  ];

  const question = 'What is 2 + 2?';
  
  for (const { model, name } of models) {
    const agent = new Agent({
      model: model,
      apiKey: model.toString().includes('gpt') ? process.env.OPENAI_API_KEY : process.env.OPENROUTER_API_KEY,
      temperature: 0,
    } as any);

    try {
      const response = await agent.run(question);
      console.log(`${name}: ${response}`);
    } catch (error) {
      console.error(`Error with ${name}:`, error);
    }
  }
  
  console.log('\n---\n');
}

// Main execution
async function main() {
  console.log('🎯 Cthulu-JS Library Examples\n');
  console.log('================================\n');

  try {
    // Run all examples
    // await basicExample();
    // await conversationExample();
    // await structuredOutputExample();
    await toolsExample();
    // await streamingExample();
    // await multiModelExample();
    
    console.log('✅ All examples completed successfully!');
  } catch (error) {
    console.error('❌ Error running examples:', error);
  }
}

// Run the examples
main().catch(console.error);