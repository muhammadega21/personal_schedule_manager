export type ClarificationTurn = {
  round: number;
  question: string;
  answer: string;
};

export type AIParseContext = {
  referenceDatetimeIso: string;
  referenceDate: string; // YYYY-MM-DD in account timezone
  timezone: string;
  locale: "id-ID";
  activeDays: number[];
  activeStart: string; // HH:mm
  activeEnd: string; // HH:mm
  categoryNames: string[];
  selectedDateContext?: string | null; // Optional date context when Quick Add opened from Calendar
};

export type AIProviderParseRequest = {
  rawInput: string;
  context: AIParseContext;
  clarificationHistory?: ClarificationTurn[];
  repairInstruction?: string;
};

export type AIProviderParseResponse = {
  provider: string;
  model: string;
  rawText: string;
  parsedJson: unknown;
};

export type AIProviderErrorKind =
  | "not_configured"
  | "timeout"
  | "rate_limit"
  | "server_error"
  | "unavailable"
  | "invalid_response";

export class AIProviderError extends Error {
  constructor(
    public readonly kind: AIProviderErrorKind,
    message: string,
    public readonly retryable: boolean = false
  ) {
    super(message);
    this.name = "AIProviderError";
  }
}

export interface AIProvider {
  readonly name: string;
  readonly model: string;
  parseActivity(request: AIProviderParseRequest): Promise<AIProviderParseResponse>;
}
