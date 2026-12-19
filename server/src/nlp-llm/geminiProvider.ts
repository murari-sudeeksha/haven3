import { GoogleGenAI } from '@google/genai';
import { getEnv } from '../config/env';
import {
  LLMClient,
  type LLMGenerateRequest,
  type LLMGenerateResponse,
  type LLMProvider
} from './llmClient';

export class GeminiProvider implements LLMProvider {
  public readonly name = 'gemini';

  isConfigured(): boolean {
    const apiKey = getEnv().GEMINI_API_KEY;
    return typeof apiKey === 'string' && apiKey.trim().length > 0;
  }

  async generate(request: LLMGenerateRequest): Promise<LLMGenerateResponse> {
    const env = getEnv();
    const apiKey = env.GEMINI_API_KEY.trim();
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    const model = env.GEMINI_MODEL;
    const timeoutMs = request.timeoutMs ?? env.GEMINI_TIMEOUT_MS;
    const controller = new AbortController();
    const timeoutHandle = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model,
        contents: request.prompt,
        config: {
          systemInstruction: request.systemInstruction,
          temperature: request.temperature ?? 0.1,
          ...(request.expectJson ? { responseMimeType: 'application/json' } : {}),
          abortSignal: controller.signal
        }
      });

      const text = response.text?.trim() ?? '';
      if (!text) {
        throw new Error('Gemini returned an empty response');
      }

      return {
        text,
        provider: this.name,
        model
      };
    } finally {
      clearTimeout(timeoutHandle);
    }
  }
}

export const defaultLLMClient = new LLMClient(new GeminiProvider());
