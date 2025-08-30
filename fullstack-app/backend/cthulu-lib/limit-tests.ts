import 'dotenv/config';
import { config } from 'dotenv';
config({ path: './.env' });
import { 
  Agent,
  OpenRouterModel,
  ConversationMemory,
  ToolManager,
  z
} from './base/index.js';
import { BaseTool } from './base/openrouter_tool.js';

// =====================================================================
// COMPREHENSIVE LIMIT TESTING SUITE
// =====================================================================

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  duration?: number;
  details?: any;
}

const results: TestResult[] = [];

function logTest(name: string, passed: boolean, error?: string, details?: any) {
  const result: TestResult = { name, passed, error, details };
  results.push(result);
  console.log(`${passed ? '✅' : '❌'} ${name}${error ? ` - ${error}` : ''}`);
  if (details) console.log(`   Details: ${JSON.stringify(details, null, 2)}`);
}

async function runWithTimeout<T>(fn: () => Promise<T>, timeoutMs: number, testName: string): Promise<T | null> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Test "${testName}" timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    fn().then((result) => {
      clearTimeout(timer);
      resolve(result);
    }).catch((error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

// =====================================================================
// 1. STREAMING FUNCTIONALITY LIMITS
// =====================================================================

async function testStreamingLimits() {
  console.log('\n🌊 Testing Streaming Functionality Limits\n');

  // Test 1: Basic streaming with different models
  for (const model of [OpenRouterModel.Gemini2dot5FlashLite, OpenRouterModel.GPT4oMini]) {
    try {
      const agent = new Agent({
        model: model,
        apiKey: model.toString().includes('gpt') ? process.env.OPENAI_API_KEY : process.env.OPENROUTER_API_KEY,
      } as any);

      const start = Date.now();
      const response = await agent.run('Count from 1 to 10 slowly', { stream: true });
      
      if (response && typeof response === 'object' && Symbol.asyncIterator in response) {
        let chunks = 0;
        let totalContent = '';
        for await (const chunk of response as AsyncGenerator<string>) {
          chunks++;
          totalContent += chunk;
          if (chunks > 100) break; // Safety limit
        }
        const duration = Date.now() - start;
        logTest(`Streaming with ${model}`, true, undefined, { chunks, duration, contentLength: totalContent.length });
      } else {
        logTest(`Streaming with ${model}`, false, 'Response is not a stream');
      }
    } catch (error) {
      logTest(`Streaming with ${model}`, false, error instanceof Error ? error.message : String(error));
    }
  }

  // Test 2: Very long streaming response
  try {
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
      max_tokens: 4000,
    } as any);

    const start = Date.now();
    const response = await runWithTimeout(
      () => agent.run('Write a very detailed 2000-word essay about machine learning', { stream: true }),
      30000,
      'Long streaming response'
    );
    
    if (response && typeof response === 'object' && Symbol.asyncIterator in response) {
      let chunks = 0;
      let totalContent = '';
      for await (const chunk of response as AsyncGenerator<string>) {
        chunks++;
        totalContent += chunk;
      }
      const duration = Date.now() - start;
      logTest('Long streaming response', true, undefined, { 
        chunks, 
        duration, 
        contentLength: totalContent.length,
        wordsApprox: totalContent.split(' ').length 
      });
    } else {
      logTest('Long streaming response', false, 'Response is not a stream');
    }
  } catch (error) {
    logTest('Long streaming response', false, error instanceof Error ? error.message : String(error));
  }

  // Test 3: Streaming with memory
  try {
    const memory = new ConversationMemory();
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
    } as any);

    // Add some context to memory
    memory.addSystemMessage('You are a helpful assistant who remembers conversation context.');
    memory.addHumanMessage('My favorite color is blue.');
    memory.addAssistantMessage('I understand that your favorite color is blue.');

    const response = await agent.run('What is my favorite color? Stream your response.', { stream: true, memory });
    
    if (response && typeof response === 'object' && Symbol.asyncIterator in response) {
      let content = '';
      for await (const chunk of response as AsyncGenerator<string>) {
        content += chunk;
      }
      const remembersColor = content.toLowerCase().includes('blue');
      logTest('Streaming with memory', remembersColor, remembersColor ? undefined : 'Failed to remember context');
    } else {
      logTest('Streaming with memory', false, 'Response is not a stream');
    }
  } catch (error) {
    logTest('Streaming with memory', false, error instanceof Error ? error.message : String(error));
  }

  // Test 4: Streaming cancellation/interruption
  try {
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
    } as any);

    const response = await agent.run('Write a very long story', { stream: true });
    
    if (response && typeof response === 'object' && Symbol.asyncIterator in response) {
      let chunks = 0;
      for await (const chunk of response as AsyncGenerator<string>) {
        chunks++;
        if (chunks === 3) break; // Early termination
      }
      logTest('Streaming early termination', true, undefined, { chunksProcessed: chunks });
    } else {
      logTest('Streaming early termination', false, 'Response is not a stream');
    }
  } catch (error) {
    logTest('Streaming early termination', false, error instanceof Error ? error.message : String(error));
  }
}

// =====================================================================
// 2. MULTIMODAL CAPABILITIES AND LIMITS
// =====================================================================

async function testMultimodalLimits() {
  console.log('\n🤖 Testing Multimodal Capabilities and Limits\n');

  // Test 1: Model switching
  const models = [
    { model: OpenRouterModel.Gemini2dot5FlashLite, apiKey: process.env.OPENROUTER_API_KEY, name: 'Gemini' },
    { model: OpenRouterModel.GPT4oMini, apiKey: process.env.OPENAI_API_KEY, name: 'GPT-4o Mini' },
  ];

  for (const { model, apiKey, name } of models) {
    try {
      const agent = new Agent({ model, apiKey } as any);
      const response = await runWithTimeout(
        () => agent.run('What is 7 * 8?'),
        10000,
        `Model switching - ${name}`
      );
      const hasCorrectAnswer = typeof response === 'string' && response.includes('56');
      logTest(`Model switching - ${name}`, hasCorrectAnswer, hasCorrectAnswer ? undefined : 'Incorrect answer');
    } catch (error) {
      logTest(`Model switching - ${name}`, false, error instanceof Error ? error.message : String(error));
    }
  }

  // Test 2: Concurrent requests with different models
  try {
    const agents = models.map(({ model, apiKey }) => new Agent({ model, apiKey } as any));
    
    const promises = agents.map((agent, i) => 
      agent.run(`Calculate ${i + 1} * 10 and explain your answer`)
    );

    const start = Date.now();
    const responses = await Promise.all(promises);
    const duration = Date.now() - start;
    
    const allSuccessful = responses.every(r => typeof r === 'string' && r.length > 0);
    logTest('Concurrent multi-model requests', allSuccessful, undefined, { duration, responseCount: responses.length });
  } catch (error) {
    logTest('Concurrent multi-model requests', false, error instanceof Error ? error.message : String(error));
  }

  // Test 3: Model-specific token limits
  for (const { model, apiKey, name } of models) {
    try {
      const agent = new Agent({ 
        model, 
        apiKey,
        max_tokens: 10 // Very low limit
      } as any);
      
      const response = await agent.run('Write a very long detailed explanation of quantum physics');
      const isShort = typeof response === 'string' && response.length < 200;
      logTest(`Token limit enforcement - ${name}`, isShort, undefined, { responseLength: typeof response === 'string' ? response.length : 0 });
    } catch (error) {
      logTest(`Token limit enforcement - ${name}`, false, error instanceof Error ? error.message : String(error));
    }
  }

  // Test 4: Model configuration changes
  try {
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
      temperature: 0.1
    } as any);

    const response1 = await agent.run('Say exactly: "Response 1"');
    
    agent.updateConfig({ temperature: 1.0 });
    const response2 = await agent.run('Say exactly: "Response 2"');
    
    logTest('Model configuration changes', true, undefined, { 
      response1: typeof response1 === 'string' ? response1.substring(0, 50) : 'not string',
      response2: typeof response2 === 'string' ? response2.substring(0, 50) : 'not string'
    });
  } catch (error) {
    logTest('Model configuration changes', false, error instanceof Error ? error.message : String(error));
  }
}

// =====================================================================
// 3. TOOL CALLING EDGE CASES
// =====================================================================

class BrokenTool extends BaseTool {
  name = 'broken_tool';
  description = 'A tool that always throws errors';
  parameters = {
    input: { type: 'string' as const, description: 'Any input' }
  };
  requiredParameters = ['input'];

  async execute(args: Record<string, any>): Promise<string> {
    throw new Error('This tool is intentionally broken');
  }
}

class SlowTool extends BaseTool {
  name = 'slow_tool';
  description = 'A tool that takes a long time to execute';
  parameters = {
    delay: { type: 'number' as const, description: 'Delay in milliseconds' }
  };
  requiredParameters = ['delay'];

  async execute(args: { delay: number }): Promise<string> {
    await new Promise(resolve => setTimeout(resolve, args.delay));
    return `Completed after ${args.delay}ms delay`;
  }
}

class ComplexTool extends BaseTool {
  name = 'complex_tool';
  description = 'A tool with complex nested parameters';
  parameters = {
    config: {
      type: 'object' as const,
      description: 'Complex configuration object',
      properties: {
        mode: { type: 'string' as const, description: 'Processing mode', enum: ['fast', 'slow', 'balanced'] },
        options: {
          type: 'object' as const,
          description: 'Additional options',
          properties: {
            retries: { type: 'number' as const, description: 'Number of retries' },
            timeout: { type: 'number' as const, description: 'Timeout in seconds' }
          }
        }
      }
    }
  };
  requiredParameters = ['config'];

  async execute(args: { config: any }): Promise<string> {
    return `Processed with config: ${JSON.stringify(args.config)}`;
  }
}

async function testToolLimits() {
  console.log('\n🔧 Testing Tool Calling Edge Cases\n');

  const toolManager = new ToolManager();
  toolManager.registerTool(new BrokenTool());
  toolManager.registerTool(new SlowTool());
  toolManager.registerTool(new ComplexTool());

  // Test 1: Error handling in tools
  try {
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
      tools: [new BrokenTool().getDefinition()],
    } as any, undefined, toolManager);

    const response = await agent.run('Use the broken_tool with input "test"');
    const handlesError = typeof response === 'string' && response.toLowerCase().includes('error');
    logTest('Tool error handling', handlesError, undefined, { responsePreview: typeof response === 'string' ? response.substring(0, 100) : 'not string' });
  } catch (error) {
    logTest('Tool error handling', false, error instanceof Error ? error.message : String(error));
  }

  // Test 2: Tool timeout (if slow tool takes too long)
  try {
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
      tools: [new SlowTool().getDefinition()],
    } as any, undefined, toolManager);

    const response = await runWithTimeout(
      () => agent.run('Use the slow_tool with delay 5000'), // 5 second delay
      15000, // 15 second timeout
      'Tool timeout test'
    );
    
    logTest('Tool execution with delay', true, undefined, { 
      responsePreview: typeof response === 'string' ? response.substring(0, 100) : 'not string' 
    });
  } catch (error) {
    logTest('Tool execution with delay', false, error instanceof Error ? error.message : String(error));
  }

  // Test 3: Complex tool parameters
  try {
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
      tools: [new ComplexTool().getDefinition()],
    } as any, undefined, toolManager);

    const response = await agent.run('Use complex_tool with mode "balanced", retries 3, and timeout 1000');
    const success = typeof response === 'string' && response.includes('balanced');
    logTest('Complex tool parameters', success, undefined, { 
      responsePreview: typeof response === 'string' ? response.substring(0, 100) : 'not string' 
    });
  } catch (error) {
    logTest('Complex tool parameters', false, error instanceof Error ? error.message : String(error));
  }

  // Test 4: Multiple tools in sequence
  try {
    const calcTool = new (await import('./base/openrouter_tool.js')).CalculatorTool();
    const timeTool = new (await import('./base/openrouter_tool.js')).CurrentTimeTool();
    
    const multiToolManager = new ToolManager();
    multiToolManager.registerTool(calcTool);
    multiToolManager.registerTool(timeTool);

    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
      tools: [calcTool.getDefinition(), timeTool.getDefinition()],
    } as any, undefined, multiToolManager);

    const response = await agent.run('First calculate 15 * 7, then get the current time');
    const hasCalculation = typeof response === 'string' && response.includes('105');
    logTest('Multiple tools in sequence', hasCalculation, undefined, { 
      responsePreview: typeof response === 'string' ? response.substring(0, 150) : 'not string' 
    });
  } catch (error) {
    logTest('Multiple tools in sequence', false, error instanceof Error ? error.message : String(error));
  }
}

// =====================================================================
// 4. MEMORY MANAGEMENT LIMITS
// =====================================================================

async function testMemoryLimits() {
  console.log('\n🧠 Testing Memory Management Limits\n');

  // Test 1: Large conversation history
  try {
    const memory = new ConversationMemory({ maxMessages: 100 });
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
    } as any);

    // Add many messages
    for (let i = 0; i < 150; i++) {
      memory.addHumanMessage(`Message ${i}: Tell me about topic ${i}`);
      memory.addAssistantMessage(`Response ${i}: This is about topic ${i}`);
    }

    const messageCount = memory.getMessages().length;
    const truncated = messageCount <= 100;
    logTest('Memory truncation', truncated, undefined, { messageCount, expectedMax: 100 });

    // Test if agent can still function with truncated memory
    const response = await agent.run('What was the last message about?', { memory });
    const responded = typeof response === 'string' && response.length > 0;
    logTest('Agent function with truncated memory', responded);
  } catch (error) {
    logTest('Memory management', false, error instanceof Error ? error.message : String(error));
  }

  // Test 2: DataStore stress test
  try {
    const memory = new ConversationMemory({ enableDataStore: true });
    const dataStore = memory.getDataStore();

    if (dataStore) {
      // Add lots of data
      for (let i = 0; i < 1000; i++) {
        dataStore.set(`key_${i}`, `value_${i}_${'x'.repeat(100)}`); // Large values
      }

      const allData = dataStore.getAll();
      const keyCount = Object.keys(allData).length;
      logTest('DataStore stress test', keyCount === 1003, undefined, { keyCount }); // 1000 + 3 default keys
    } else {
      logTest('DataStore stress test', false, 'DataStore not available');
    }
  } catch (error) {
    logTest('DataStore stress test', false, error instanceof Error ? error.message : String(error));
  }

  // Test 3: Memory serialization/deserialization
  try {
    const memory1 = new ConversationMemory();
    memory1.addSystemMessage('You are a test assistant');
    memory1.addHumanMessage('Hello');
    memory1.addAssistantMessage('Hi there!');
    memory1.setData('testKey', 'testValue');

    const serialized = JSON.stringify(memory1.toJSON());
    const memory2 = ConversationMemory.fromJSON(JSON.parse(serialized));

    const messages1 = memory1.getMessages();
    const messages2 = memory2.getMessages();
    const messagesMatch = messages1.length === messages2.length;
    const dataMatches = memory2.getData('testKey') === 'testValue';

    logTest('Memory serialization', messagesMatch && dataMatches, undefined, {
      originalMessages: messages1.length,
      deserializedMessages: messages2.length,
      dataPreserved: dataMatches
    });
  } catch (error) {
    logTest('Memory serialization', false, error instanceof Error ? error.message : String(error));
  }

  // Test 4: Memory with placeholder replacement
  try {
    const memory = new ConversationMemory();
    memory.setData('userName', 'Alice');
    memory.setData('userAge', 25);
    
    memory.addSystemMessage('User name is <userName> and age is <userAge>');
    const messages = memory.getMessages();
    const systemMessage = messages.find(m => m.role === 'system');
    
    const hasReplacements = systemMessage?.content ? systemMessage.content.includes('Alice') && systemMessage.content.includes('25') : false;
    logTest('Memory placeholder replacement', hasReplacements, undefined, {
      systemMessage: systemMessage?.content
    });
  } catch (error) {
    logTest('Memory placeholder replacement', false, error instanceof Error ? error.message : String(error));
  }
}

// =====================================================================
// 5. STRUCTURED OUTPUT LIMITS
// =====================================================================

async function testStructuredOutputLimits() {
  console.log('\n📋 Testing Structured Output Limits\n');

  // Test 1: Complex nested schema
  try {
    const ComplexSchema = z.object({
      metadata: z.object({
        id: z.string(),
        timestamp: z.string(),
        version: z.number()
      }),
      data: z.object({
        users: z.array(z.object({
          name: z.string(),
          email: z.string().email(),
          roles: z.array(z.enum(['admin', 'user', 'guest'])),
          profile: z.object({
            age: z.number().min(0).max(150),
            location: z.string().optional(),
            preferences: z.record(z.boolean())
          })
        })),
        settings: z.record(z.union([z.string(), z.number(), z.boolean()]))
      })
    });

    const agent = new Agent({
      model: OpenRouterModel.GPT4oMini,
      apiKey: process.env.OPENAI_API_KEY,
    } as any);

    const response = await agent.run(
      'Create a sample data structure with 2 users: John (admin, age 30, likes coffee) and Jane (user, age 25, likes tea)',
      ComplexSchema
    );

    const isStructured = typeof response === 'object' && 'parsed_output' in response;
    logTest('Complex nested schema', isStructured, undefined, {
      hasStructuredOutput: isStructured,
      userCount: isStructured ? response.parsed_output.data.users.length : 0
    });
  } catch (error) {
    logTest('Complex nested schema', false, error instanceof Error ? error.message : String(error));
  }

  // Test 2: Schema with different model (test compatibility)
  try {
    const SimpleSchema = z.object({
      answer: z.number(),
      explanation: z.string()
    });

    // Test with OpenRouter model that might not support structured output as well
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
    } as any);

    const response = await agent.run('What is 42 + 58? Provide the answer and a brief explanation.', SimpleSchema);
    const isStructured = typeof response === 'object' && 'parsed_output' in response;
    const hasCorrectAnswer = isStructured && response.parsed_output.answer === 100;
    
    logTest('Schema with Gemini model', isStructured && hasCorrectAnswer, undefined, {
      isStructured,
      answer: isStructured ? response.parsed_output.answer : 'N/A'
    });
  } catch (error) {
    logTest('Schema with Gemini model', false, error instanceof Error ? error.message : String(error));
  }

  // Test 3: Invalid schema handling
  try {
    // This should fail gracefully
    const agent = new Agent({
      model: OpenRouterModel.GPT4oMini,
      apiKey: process.env.OPENAI_API_KEY,
    } as any);

    const BadSchema = z.object({
      impossible: z.string().refine(val => val.length > 1000, 'Must be very long')
    });

    const response = await agent.run('Say hello', BadSchema);
    // This might fail, which is expected
    logTest('Invalid schema handling', false, 'Expected to fail with complex constraints');
  } catch (error) {
    logTest('Invalid schema handling', true, 'Correctly failed with invalid schema');
  }
}

// =====================================================================
// 6. ERROR HANDLING AND RECOVERY
// =====================================================================

async function testErrorHandling() {
  console.log('\n🚨 Testing Error Handling and Recovery\n');

  // Test 1: Invalid API key
  try {
    const agent = new Agent({
      model: OpenRouterModel.GPT4oMini,
      apiKey: 'invalid-api-key-12345',
    } as any);

    await agent.run('Hello');
    logTest('Invalid API key handling', false, 'Should have thrown an error');
  } catch (error) {
    const isAuthError = error instanceof Error && (
      error.message.includes('401') || 
      error.message.includes('unauthorized') || 
      error.message.includes('invalid') ||
      error.message.includes('authentication')
    );
    logTest('Invalid API key handling', isAuthError, isAuthError ? undefined : 'Unexpected error type');
  }

  // Test 2: Network timeout simulation
  try {
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: process.env.OPENROUTER_API_KEY,
      max_tokens: 4000,
    } as any);

    // Request something that should be very long, then timeout quickly
    const response = await runWithTimeout(
      () => agent.run('Write a 5000-word detailed technical manual about quantum computing'),
      5000, // Very short timeout
      'Network timeout simulation'
    );
    
    logTest('Network timeout handling', false, 'Should have timed out');
  } catch (error) {
    const isTimeoutError = error instanceof Error && error.message.includes('timed out');
    logTest('Network timeout handling', isTimeoutError);
  }

  // Test 3: Empty/invalid input handling
  const invalidInputs = ['', '   ', '\n\n\n', null, undefined];
  
  for (const input of invalidInputs) {
    try {
      const agent = new Agent({
        model: OpenRouterModel.Gemini2dot5FlashLite,
        apiKey: process.env.OPENROUTER_API_KEY,
      } as any);

      const response = await agent.run(input as any);
      const handledGracefully = typeof response === 'string';
      logTest(`Invalid input handling: ${JSON.stringify(input)}`, handledGracefully);
    } catch (error) {
      logTest(`Invalid input handling: ${JSON.stringify(input)}`, true, 'Correctly rejected invalid input');
    }
  }

  // Test 4: Model switching after error
  try {
    const agent = new Agent({
      model: OpenRouterModel.Gemini2dot5FlashLite,
      apiKey: 'invalid-key',
    } as any);

    try {
      await agent.run('Hello');
    } catch {
      // Expected to fail
    }

    // Now switch to valid configuration
    agent.updateConfig({
      apiKey: process.env.OPENROUTER_API_KEY
    });

    const response = await agent.run('Hello');
    const recovered = typeof response === 'string' && response.length > 0;
    logTest('Recovery after error', recovered);
  } catch (error) {
    logTest('Recovery after error', false, error instanceof Error ? error.message : String(error));
  }
}

// =====================================================================
// MAIN TEST RUNNER
// =====================================================================

async function runAllTests() {
  console.log('🧪 COMPREHENSIVE LIMIT TESTING SUITE');
  console.log('=====================================\n');

  const startTime = Date.now();

  await testStreamingLimits();
  await testMultimodalLimits();
  await testToolLimits();
  await testMemoryLimits();
  await testStructuredOutputLimits();
  await testErrorHandling();

  const endTime = Date.now();
  const duration = endTime - startTime;

  // Summary
  console.log('\n📊 TEST SUMMARY');
  console.log('================');
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const total = results.length;

  console.log(`Total Tests: ${total}`);
  console.log(`Passed: ${passed} ✅`);
  console.log(`Failed: ${failed} ❌`);
  console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%`);
  console.log(`Total Duration: ${(duration / 1000).toFixed(1)}s`);

  if (failed > 0) {
    console.log('\n❌ FAILED TESTS:');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`   - ${r.name}: ${r.error}`);
    });
  }

  console.log('\n🎯 LIMIT FINDINGS:');
  console.log('==================');
  
  // Extract key findings from successful tests
  const findings = results.filter(r => r.passed && r.details).map(r => ({
    test: r.name,
    findings: r.details
  }));

  findings.forEach(f => {
    console.log(`${f.test}:`);
    Object.entries(f.findings).forEach(([key, value]) => {
      console.log(`   ${key}: ${value}`);
    });
    console.log('');
  });
}

// Run the tests
runAllTests().catch(console.error);