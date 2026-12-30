import { describe, expect, it, vi } from "vitest";
import { AIProviderError } from "../../integrations/ai/ai-provider.interface.js";
import { OpenRouterAIProvider } from "../../integrations/ai/openrouter.provider.js";
import { aiModelOutputSchema, parseActivityRequestSchema } from "./ai-activity.schema.js";

describe("AI model output Zod schema (Indonesian dataset)", () => {
  it("accepts single activity with duration and null start_time (AT-09)", () => {
    const parsed = aiModelOutputSchema.safeParse({
      intent: "create_activities",
      activities: [
        {
          title: "Belajar React",
          date: "2026-12-31",
          start_time: null,
          end_time: null,
          duration_minutes: 60,
          priority: "important",
          category_name: null,
          flexibility: "flexible",
          recurrence: null,
          deadline: null,
          notes: null,
          missing_fields: [],
          schedule_requested: false
        }
      ],
      clarification_required: false,
      clarification_questions: []
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts range 'dari jam 8 sampai 12' and multi-activity batch", () => {
    const parsed = aiModelOutputSchema.safeParse({
      intent: "create_activities",
      activities: [
        {
          title: "Kuliah Sistem Informasi",
          date: "2026-12-31",
          start_time: "08:00",
          end_time: "12:00",
          duration_minutes: 240,
          priority: "critical",
          flexibility: "fixed"
        },
        {
          title: "Baca buku",
          date: "2026-12-31",
          start_time: null,
          end_time: null,
          duration_minutes: 30,
          priority: "optional",
          flexibility: "flexible"
        }
      ],
      clarification_required: false,
      clarification_questions: []
    });
    expect(parsed.success).toBe(true);
  });

  it("accepts recurring Senin-Jumat template output", () => {
    const parsed = aiModelOutputSchema.safeParse({
      intent: "create_activities",
      activities: [
        {
          title: "Belajar programming",
          date: "2027-01-04",
          start_time: "19:00",
          end_time: "20:00",
          duration_minutes: 60,
          priority: "important",
          flexibility: "flexible",
          recurrence: {
            frequency: "weekly",
            iso_weekdays: [5, 1, 3, 2, 4],
            starts_on: "2027-01-04",
            ends_on: null
          }
        }
      ],
      clarification_required: false,
      clarification_questions: []
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.activities[0]?.recurrence?.iso_weekdays).toEqual([1, 2, 3, 4, 5]);
    }
  });

  it("accepts clarification response for ambiguous input", () => {
    const parsed = aiModelOutputSchema.safeParse({
      intent: "create_activities",
      activities: [],
      clarification_required: true,
      clarification_questions: [
        {
          field: "duration_minutes",
          question: "Berapa lama kamu ingin belajar programming?",
          options: ["30 menit", "1 jam", "2 jam"]
        }
      ]
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects invalid intent, invalid time range, invalid priority ('low'), and bad recurrence", () => {
    expect(
      aiModelOutputSchema.safeParse({
        intent: "delete_schedule",
        activities: [],
        clarification_required: false,
        clarification_questions: []
      }).success
    ).toBe(false);

    expect(
      aiModelOutputSchema.safeParse({
        intent: "create_activities",
        activities: [
          {
            title: "Rapat",
            date: "2026-12-31",
            start_time: "12:00",
            end_time: "10:00"
          }
        ]
      }).success
    ).toBe(false);

    expect(
      aiModelOutputSchema.safeParse({
        intent: "create_activities",
        activities: [{ title: "Hiburan", priority: "low" }]
      }).success
    ).toBe(false);

    expect(
      aiModelOutputSchema.safeParse({
        intent: "create_activities",
        activities: [
          {
            title: "Rutinitas",
            recurrence: {
              frequency: "weekly",
              iso_weekdays: [1, 3],
              starts_on: "2027-01-10",
              ends_on: "2027-01-05"
            }
          }
        ]
      }).success
    ).toBe(false);
  });

  it("rejects blank parse request text", () => {
    expect(parseActivityRequestSchema.safeParse({ text: "   " }).success).toBe(false);
  });
});

describe("OpenRouterAIProvider adapter", () => {
  const sampleContext = {
    referenceDatetimeIso: "2026-12-30T17:00:00.000Z",
    referenceDate: "2026-12-31",
    timezone: "Asia/Jakarta",
    locale: "id-ID" as const,
    activeDays: [1, 2, 3, 4, 5],
    activeStart: "07:00",
    activeEnd: "22:00",
    categoryNames: ["Akademik", "Learning"]
  };

  it("throws not_configured when API key or model is missing", async () => {
    const missingKey = new OpenRouterAIProvider({
      apiKey: "",
      model: "openai/gpt-4o-mini",
      timeoutMs: 5000
    });
    await expect(
      missingKey.parseActivity({ rawInput: "Besok baca buku", context: sampleContext })
    ).rejects.toMatchObject({ kind: "not_configured" });

    const missingModel = new OpenRouterAIProvider({
      apiKey: "test-key",
      model: "",
      timeoutMs: 5000
    });
    await expect(
      missingModel.parseActivity({ rawInput: "Besok baca buku", context: sampleContext })
    ).rejects.toMatchObject({ kind: "not_configured" });
  });

  it("retries once on HTTP 429, strips JSON fence, and sends Bearer token via header", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("rate limited", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "openai/gpt-4o-mini",
            choices: [
              {
                message: {
                  content:
                    "```json\n" +
                    JSON.stringify({
                      intent: "create_activities",
                      activities: [{ title: "Baca buku", duration_minutes: 30 }],
                      clarification_required: false,
                      clarification_questions: []
                    }) +
                    "\n```"
                }
              }
            ]
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const provider = new OpenRouterAIProvider({
      apiKey: "sk-or-test-key",
      model: "openai/gpt-4o-mini",
      timeoutMs: 5000,
      maxRetries: 1,
      fetchImpl: fetchMock
    });

    const result = await provider.parseActivity({
      rawInput: "Baca buku 30 menit",
      context: sampleContext
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const firstCallUrl = String(fetchMock.mock.calls[0]?.[0] ?? "");
    expect(firstCallUrl).toBe("https://openrouter.ai/api/v1/chat/completions");
    expect(firstCallUrl).not.toContain("sk-or-test-key");
    const firstHeaders = fetchMock.mock.calls[0]?.[1]?.headers as Record<string, string>;
    expect(firstHeaders.Authorization).toBe("Bearer sk-or-test-key");
    expect(result.provider).toBe("openrouter");
    expect(result.model).toBe("openai/gpt-4o-mini");
  });

  it("falls back once without response_format when model rejects it", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response('{"error":"response_format unsupported"}', { status: 400 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            model: "meta-llama/test",
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    intent: "create_activities",
                    activities: [{ title: "Lari pagi", duration_minutes: 45 }],
                    clarification_required: false,
                    clarification_questions: []
                  })
                }
              }
            ]
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const provider = new OpenRouterAIProvider({
      apiKey: "sk-or-test-key",
      model: "meta-llama/test",
      timeoutMs: 5000,
      maxRetries: 1,
      fetchImpl: fetchMock
    });

    const result = await provider.parseActivity({
      rawInput: "Lari pagi 45 menit",
      context: sampleContext
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const secondBody = JSON.parse(String(fetchMock.mock.calls[1]?.[1]?.body ?? "{}"));
    expect(secondBody.response_format).toBeUndefined();
    expect(result.model).toBe("meta-llama/test");
  });

  it("throws timeout AIProviderError after retry when aborted", async () => {
    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(abortErr);

    const provider = new OpenRouterAIProvider({
      apiKey: "sk-or-test-key",
      model: "openai/gpt-4o-mini",
      timeoutMs: 5000,
      maxRetries: 1,
      fetchImpl: fetchMock
    });

    await expect(
      provider.parseActivity({ rawInput: "Tes timeout", context: sampleContext })
    ).rejects.toBeInstanceOf(AIProviderError);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
