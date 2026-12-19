import { getEnv } from '../config/env';

export interface LLMGenerateRequest {
  systemInstruction: string;
  prompt: string;
  expectJson?: boolean;
  temperature?: number;
  timeoutMs?: number;
}

export interface LLMGenerateResponse {
  text: string;
  provider: string;
  model: string;
}

/**
 * Provider-independent LLM interface so Gemini can be swapped with OpenAI,
 * Llama, or any other backend provider without changing application logic.
 */
export interface LLMProvider {
  readonly name: string;
  isConfigured(): boolean;
  generate(request: LLMGenerateRequest): Promise<LLMGenerateResponse>;
}

export class LLMClient {
  private provider: LLMProvider;

  constructor(provider: LLMProvider) {
    this.provider = provider;
  }

  setProvider(provider: LLMProvider): void {
    this.provider = provider;
  }

  getProviderName(): string {
    return this.provider.name;
  }

  isConfigured(): boolean {
    return this.provider.isConfigured();
  }

  async generate(request: LLMGenerateRequest): Promise<LLMGenerateResponse> {
    if (!this.provider.isConfigured()) {
      throw new Error(`LLM provider "${this.provider.name}" is not configured (missing API key)`);
    }

    const timeoutMs = request.timeoutMs ?? getEnv().GEMINI_TIMEOUT_MS;
    let timer: NodeJS.Timeout | undefined;

    try {
      return await Promise.race([
        this.provider.generate({ ...request, timeoutMs }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`LLM request timed out after ${timeoutMs}ms`)),
            timeoutMs
          );
        })
      ]);
    } finally {
      if (timer) {
        clearTimeout(timer);
      }
    }
  }
}

export function extractJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}
