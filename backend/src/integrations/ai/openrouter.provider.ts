import {
  AIProvider,
  AIProviderError,
  AIProviderParseRequest,
  AIProviderParseResponse
} from "./ai-provider.interface.js";
import {
  ACTIVITY_PARSER_SYSTEM_PROMPT,
  buildActivityParserUserPrompt
} from "./prompts/activity-parser.prompt.js";

type OpenRouterChatCompletionPayload = {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
};

export type OpenRouterProviderOptions = {
  apiKey: string;
  model: string;
  timeoutMs: number;
  maxRetries?: number;
  baseUrl?: string;
  siteUrl?: string;
  appName?: string;
  fetchImpl?: typeof fetch;
};

function stripJsonCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match?.[1] ? match[1].trim() : trimmed;
}

function extractMessageText(
  content: string | Array<{ type?: string; text?: string }> | undefined
): string {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .filter((part) => typeof part.text === "string")
      .map((part) => part.text ?? "")
      .join("");
  }
  return "";
}

export class OpenRouterAIProvider implements AIProvider {
  readonly name = "openrouter";
  readonly model: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseUrl: string;
  private readonly siteUrl: string;
  private readonly appName: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OpenRouterProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.model = options.model.trim();
    this.timeoutMs = options.timeoutMs;
    this.maxRetries = options.maxRetries ?? 1;
    this.baseUrl = (options.baseUrl ?? "https://openrouter.ai/api/v1").replace(/\/+$/, "");
    this.siteUrl = options.siteUrl ?? "";
    this.appName = options.appName ?? "Personal Schedule Manager";
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async parseActivity(request: AIProviderParseRequest): Promise<AIProviderParseResponse> {
    if (!this.apiKey || !this.model) {
      throw new AIProviderError(
        "not_configured",
        "Layanan AI OpenRouter belum dikonfigurasi pada server.",
        false
      );
    }

    const endpoint = `${this.baseUrl}/chat/completions`;
    const baseBody = {
      model: this.model,
      messages: [
        { role: "system", content: ACTIVITY_PARSER_SYSTEM_PROMPT },
        { role: "user", content: buildActivityParserUserPrompt(request) }
      ],
      temperature: 0.1
    };

    let lastError: AIProviderError | null = null;
    let useJsonResponseFormat = true;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const body = useJsonResponseFormat
        ? { ...baseBody, response_format: { type: "json_object" } }
        : baseBody;

      try {
        return await this.executeOnce(endpoint, body);
      } catch (error) {
        if (error instanceof AIProviderError && error.kind === "unavailable" && useJsonResponseFormat) {
          // Some OpenRouter models reject response_format; fall back once without it.
          if (error.message.includes("response_format")) {
            useJsonResponseFormat = false;
            return await this.executeOnce(endpoint, baseBody);
          }
        }

        const providerError =
          error instanceof AIProviderError
            ? error
            : new AIProviderError("unavailable", "Layanan AI tidak dapat dihubungi.", false);
        lastError = providerError;

        if (!providerError.retryable || attempt >= this.maxRetries) {
          throw providerError;
        }
      }
    }

    throw lastError ?? new AIProviderError("unavailable", "Layanan AI tidak tersedia.", false);
  }

  private async executeOnce(endpoint: string, body: unknown): Promise<AIProviderParseResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
        "X-Title": this.appName
      };
      if (this.siteUrl) {
        headers["HTTP-Referer"] = this.siteUrl;
      }

      const response = await this.fetchImpl(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: controller.signal
      });

      if (response.status === 429) {
        throw new AIProviderError("rate_limit", "Batas permintaan layanan AI tercapai.", true);
      }
      if (response.status >= 500) {
        throw new AIProviderError("server_error", "Server layanan AI sedang bermasalah.", true);
      }
      if (!response.ok) {
        let detail = "";
        try {
          const text = await response.text();
          if (text.toLowerCase().includes("response_format")) {
            detail = " (response_format not supported)";
          }
        } catch {
          // Ignore unreadable body.
        }
        throw new AIProviderError("unavailable", `Layanan AI menolak permintaan.${detail}`, false);
      }

      const data = (await response.json()) as OpenRouterChatCompletionPayload;
      const rawText = extractMessageText(data.choices?.[0]?.message?.content);
      if (!rawText.trim()) {
        throw new AIProviderError("invalid_response", "Respons layanan AI kosong.", false);
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(stripJsonCodeFence(rawText));
      } catch {
        throw new AIProviderError(
          "invalid_response",
          "Respons layanan AI bukan JSON valid.",
          false
        );
      }

      return {
        provider: this.name,
        model: data.model?.trim() || this.model,
        rawText,
        parsedJson
      };
    } catch (error) {
      if (error instanceof AIProviderError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new AIProviderError("timeout", "Layanan AI melewati batas waktu tunggu.", true);
      }
      throw new AIProviderError("unavailable", "Layanan AI tidak tersedia.", false);
    } finally {
      clearTimeout(timer);
    }
  }
}
