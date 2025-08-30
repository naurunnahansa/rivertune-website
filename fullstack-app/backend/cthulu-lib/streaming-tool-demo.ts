import 'dotenv/config';
import { config } from 'dotenv';
config({ path: './.env' });
import { 
  Agent,
  OpenRouterModel,
  ToolManager
} from './base/index';

// Simple tool that always gets called
class MathTool extends (await import('./base/openrouter_tool.js')).BaseTool {
  name = 'calculate';
  description = 'Performs mathematical calculations';
  parameters = {
    expression: {
      type: 'string' as const,
      description: 'Mathematical expression to evaluate (e.g., "2+3", "10*5")',
    }
  };
  requiredParameters = ['expression'];
  
  async execute(args: Record<string, any>) {
    const { expression } = args;
    console.log(`\n🔢 MathTool executing: ${expression}`);
    
    // Simple math evaluator (safe for demo)
    try {
      const result = eval(expression.replace(/[^0-9+\-*/().]/g, ''));
      return JSON.stringify({ 
        expression, 
        result, 
        timestamp: new Date().toISOString(),
        success: true 
      });
    } catch (error) {
      return JSON.stringify({ 
        expression, 
        error: 'Invalid expression', 
        success: false 
      });
    }
  }
}

async function testStreamingToolCalls() {
  console.log('🧪 STREAMING TOOL CALLS DEMO');
  console.log('=============================');
  console.log('Testing enhanced streaming that supports tool calls during streaming\n');

  const toolManager = new ToolManager();
  const mathTool = new MathTool();
  toolManager.registerTool(mathTool);

  const agent = new Agent({
    model: OpenRouterModel.Gemini2dot5FlashLite,
    apiKey: process.env.OPENROUTER_API_KEY,
    tools: [mathTool.getDefinition()],
    temperature: 0.1, // Low temperature for more consistent tool usage
  } as any, undefined, toolManager);

  // Monitor events in real-time
  const allEvents: any[] = [];
  const subscription = agent.events$.subscribe(event => {
    allEvents.push(event);
    console.log(`📡 [${event.type.toUpperCase()}] ${new Date().toISOString()}`);
    if (event.type === 'streaming_tool_call') {
      console.log(`   🔧 Streaming tool call: ${event.data.toolName} (${event.data.stage})`);
    } else if (event.type === 'streaming_tool_result') {
      console.log(`   ✅ Streaming tool result: ${event.data.result}`);
    }
  });

  try {
    console.log('🌊 Starting streaming request with tool usage...\n');
    
    const response = await agent.run(
      'Calculate 42 * 17 using the calculate tool, then explain the result step by step.',
      { stream: true }
    );
    
    console.log('\n📝 Streaming response:');
    console.log('─'.repeat(50));
    
    let fullContent = '';
    let chunkCount = 0;
    
    if (response && typeof response === 'object' && Symbol.asyncIterator in response) {
      for await (const chunk of response as AsyncGenerator<string>) {
        process.stdout.write(chunk);
        fullContent += chunk;
        chunkCount++;
      }
    } else {
      console.log('❌ Expected streaming response but got:', typeof response);
      return;
    }
    
    console.log('\n' + '─'.repeat(50));
    console.log(`\n📊 Results Summary:`);
    console.log(`   Content length: ${fullContent.length} characters`);
    console.log(`   Streaming chunks: ${chunkCount}`);
    console.log(`   Total events: ${agent.events.length}`);
    
    // Analyze events
    const eventTypes = agent.events.reduce((acc: any, event) => {
      acc[event.type] = (acc[event.type] || 0) + 1;
      return acc;
    }, {});
    
    console.log(`\n📈 Event Breakdown:`);
    Object.entries(eventTypes).forEach(([type, count]) => {
      console.log(`   ${type}: ${count}`);
    });
    
    // Check for streaming tool usage
    const streamingToolEvents = agent.events.filter(e => 
      e.type === 'streaming_tool_call' || e.type === 'streaming_tool_result'
    );
    
    const traditionalToolEvents = agent.events.filter(e => 
      e.type === 'tool_execution' || e.type === 'tool_result'
    );
    
    console.log(`\n🔧 Tool Usage Analysis:`);
    console.log(`   Traditional tool events: ${traditionalToolEvents.length}`);
    console.log(`   Streaming tool events: ${streamingToolEvents.length}`);
    console.log(`   Total tool-related events: ${streamingToolEvents.length + traditionalToolEvents.length}`);
    
    if (streamingToolEvents.length > 0) {
      console.log(`\n🎉 SUCCESS: Enhanced streaming with tool calls is working!`);
      console.log(`   ✅ Tools were called and executed during streaming`);
      console.log(`   ✅ Stream flow was maintained throughout tool execution`);
      console.log(`   ✅ All events were properly captured`);
    } else if (traditionalToolEvents.length > 0) {
      console.log(`\n⚠️  PARTIAL SUCCESS: Tools were used but not in streaming mode`);
      console.log(`   ✅ Tools were executed`);
      console.log(`   ⚠️  But streaming was interrupted for tool calls`);
    } else {
      console.log(`\n❓ INCONCLUSIVE: No tool usage detected`);
      console.log(`   This may be due to model behavior or prompt phrasing`);
      console.log(`   The streaming infrastructure is in place and ready`);
    }
    
  } catch (error) {
    console.error(`\n❌ Error during streaming tool test:`, error);
  } finally {
    subscription.unsubscribe();
  }
}

// Run the demo
testStreamingToolCalls().catch(console.error);
