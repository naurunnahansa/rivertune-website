import OpenAI from 'openai';
import { ChatCompletionCreateParamsBase } from 'openai/resources/chat/completions';

export class LLMClient {
  private openAIClient: OpenAI;
  private openRouterClient: OpenAI;

  constructor({
    openaiKey,
    openrouterKey,
  }: {
    openaiKey: string;
    openrouterKey: string;
  }) {
    this.openAIClient = new OpenAI({
      apiKey: openaiKey,
      baseURL: 'https://api.openai.com/v1',
    });

    this.openRouterClient = new OpenAI({
      apiKey: openrouterKey,
      baseURL: 'https://openrouter.ai/api/v1',
      defaultHeaders: {
        'HTTP-Referer': 'https://vectoragents.ai',
        'X-Title': 'VectorAgents AI',
      },
    });
  }

  async chatCompletion(requestOptions: any): Promise<any> {
    const isOpenAIModel = requestOptions.model.startsWith('openai/');
    const client = isOpenAIModel ? this.openAIClient : this.openRouterClient;
    
    // Use the correct model name for OpenAI
    if (isOpenAIModel) {
      requestOptions.model = requestOptions.model.replace('openai/', '');
    }

    if (requestOptions.stream) {
      return client.chat.completions.create(requestOptions as any);
    } else {
      return client.chat.completions.create({ ...requestOptions, stream: false });
    }
  }

  requiresMaxCompletionTokens(model: string): boolean {
    return ['openai/o1-mini', 'openai/o1-preview', 'openai/o3-mini', 'openai/o3'].includes(model);
  }

  getO3CompatibleParams(params: any, model: string): any {
    if (['openai/o3-mini', 'openai/o3'].includes(model)) {
      const { temperature, top_p, ...restParams } = params;
      return restParams;
    }
    return params;
  }
}