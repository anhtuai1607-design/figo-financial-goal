import { createServerFn } from "@tanstack/react-start";
import { GoogleGenAI, type GenerateContentResponse } from "@google/genai";
import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  buildAssistantSystemInstruction,
  classifyAssistantQuery,
  sanitizeGeminiModel,
} from "./assistant-context";
import { cleanAssistantText } from "./assistant-format";
import type { ChatSource } from "./types";

const Input = z.object({
  context: z.string().max(20000),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) }))
    .min(1)
    .max(20),
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRetryableStatus(status?: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

function extractStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const obj = err as { status?: number; statusCode?: number; code?: number };
  if (typeof obj.status === "number") return obj.status;
  if (typeof obj.statusCode === "number") return obj.statusCode;
  if (typeof obj.code === "number") return obj.code;
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b429\b|RESOURCE_EXHAUSTED/i.test(msg)) return 429;
  if (/\b403\b|PERMISSION_DENIED/i.test(msg)) return 403;
  if (/\b401\b|UNAUTHORIZED/i.test(msg)) return 401;
  if (/\b400\b|API_KEY_INVALID|INVALID_ARGUMENT/i.test(msg)) return 400;
  if (/\b404\b|NOT_FOUND/i.test(msg)) return 404;
  return undefined;
}

function mapAiError(err: unknown, usedPaidModel: boolean): string {
  const status = extractStatus(err);
  const msg = err instanceof Error ? err.message : String(err);
  if (status === 429) {
    return usedPaidModel
      ? "Đã chạm giới hạn lượt gọi Gemini (429). Vui lòng kiểm tra gói thanh toán trong Settings > Secrets hoặc thử lại sau ít phút."
      : "Trợ lý AI đang nhận nhiều yêu cầu (429), vui lòng thử lại sau ít phút.";
  }
  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)
  ) {
    return "API key Gemini chưa hợp lệ hoặc chưa đủ quyền (400/403). Vui lòng kiểm tra lại GEMINI_API_KEY trong Settings > Secrets.";
  }
  if (status === 400) {
    return "Yêu cầu gửi tới trợ lý AI chưa hợp lệ (400), vui lòng thử diễn đạt ngắn gọn hơn.";
  }
  if (status === 404) {
    return "Model AI được cấu hình không khả dụng (404). Vui lòng kiểm tra lại cấu hình model.";
  }
  return "Không kết nối được trợ lý AI lúc này, vui lòng thử lại sau.";
}

function cleanEnvSecret(raw?: string): string {
  return (raw ?? "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim();
}

function extractGroundingSources(response: GenerateContentResponse): ChatSource[] {
  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks)) return [];
  const seen = new Set<string>();
  const out: ChatSource[] = [];
  for (const chunk of chunks) {
    const uri = chunk.web?.uri?.trim();
    const rawTitle = chunk.web?.title?.trim();
    if (!uri || !/^https?:\/\//i.test(uri) || seen.has(uri)) continue;
    seen.add(uri);
    let fallbackHost = uri;
    try {
      fallbackHost = new URL(uri).hostname.replace(/^www\./, "");
    } catch {
      /* keep raw uri */
    }
    out.push({ title: rawTitle || fallbackHost, uri });
    if (out.length >= 5) break;
  }
  return out;
}

async function askWithGemini(
  apiKey: string,
  modelName: string,
  systemInstruction: string,
  messages: Array<{ role: "user" | "assistant"; content: string }>,
): Promise<{ text: string; sources: ChatSource[] }> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const model = sanitizeGeminiModel(modelName);
  const contents = messages.map((m) => ({
    role: m.role === "assistant" ? ("model" as const) : ("user" as const),
    parts: [{ text: m.content }],
  }));

  const delays = [0, 600, 1400];
  let lastError: unknown;
  let useGoogleSearch = true;

  for (let attempt = 0; attempt < delays.length; attempt++) {
    const delay = delays[attempt] ?? 0;
    if (delay > 0) await sleep(delay);
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          ...(useGoogleSearch ? { tools: [{ googleSearch: {} }] } : {}),
        },
      });
      const text = cleanAssistantText(response.text?.trim() ?? "");
      if (text) {
        return { text, sources: extractGroundingSources(response) };
      }
      throw new Error("Empty Gemini response");
    } catch (err) {
      lastError = err;
      const status = extractStatus(err);
      const errMsg = err instanceof Error ? err.message : String(err);
      // Nếu endpoint không hỗ trợ Google Search tool (400 về tool/search), thử lại không kèm tool
      if (
        useGoogleSearch &&
        status === 400 &&
        !/API_KEY_INVALID|API key not valid/i.test(errMsg) &&
        /(tool|search|grounding)/i.test(errMsg)
      ) {
        useGoogleSearch = false;
        continue;
      }
      if (!isRetryableStatus(status) || attempt === delays.length - 1) {
        throw err;
      }
    }
  }

  throw lastError ?? new Error("Gemini request failed");
}

export const askAssistant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }) => {
    const lastUserQuery =
      [...data.messages].reverse().find((m) => m.role === "user")?.content ?? "";
    const mode = classifyAssistantQuery(lastUserQuery);
    const systemInstruction = buildAssistantSystemInstruction(mode, data.context);

    const geminiEnvKey = cleanEnvSecret(process.env["GEMINI_API_KEY"]);
    const genericKey = cleanEnvSecret(process.env["AI_API_KEY"]);
    const baseUrl = cleanEnvSecret(process.env["AI_BASE_URL"]);
    const envModel =
      cleanEnvSecret(process.env["GEMINI_MODEL"]) || cleanEnvSecret(process.env["AI_MODEL"]);

    const genericLooksLikeGemini =
      Boolean(genericKey) &&
      (genericKey!.startsWith("AIza") ||
        baseUrl.includes("generativelanguage.googleapis.com") ||
        (!baseUrl && (envModel || "").toLowerCase().includes("gemini")));

    const effectiveGeminiKey = geminiEnvKey || (genericLooksLikeGemini ? genericKey : "");

    if (effectiveGeminiKey) {
      const model = sanitizeGeminiModel(envModel);
      const isPaid = model !== "gemini-4-hydrogen" && model !== "gemini-3.1-flash-lite";
      try {
        const result = await askWithGemini(
          effectiveGeminiKey,
          model,
          systemInstruction,
          data.messages,
        );
        return {
          text: result.text,
          sources: result.sources,
          error: result.text ? null : "Trợ lý chưa trả lời được, thử lại sau.",
        };
      } catch (err) {
        console.error("[assistant] Gemini error:", err);
        return { text: "", sources: [] as ChatSource[], error: mapAiError(err, isPaid) };
      }
    }

    if (!genericKey) {
      console.error("[assistant] Thiếu GEMINI_API_KEY hoặc AI_API_KEY trong biến môi trường.");
      return {
        text: "",
        sources: [] as ChatSource[],
        error:
          "Trợ lý AI chưa được cấu hình. Vui lòng thiết lập GEMINI_API_KEY trong Settings > Secrets.",
      };
    }

    const provider = createOpenAI({
      baseURL: baseUrl || "https://api.openai.com/v1",
      apiKey: genericKey,
    });

    try {
      const result = streamText({
        model: provider.chat(envModel || "gpt-4o-mini"),
        system: systemInstruction,
        messages: data.messages,
      });
      const text = cleanAssistantText((await result.text).trim());
      return {
        text,
        sources: [] as ChatSource[],
        error: text ? null : "Trợ lý chưa trả lời được, thử lại sau.",
      };
    } catch (err) {
      console.error("[assistant] OpenAI-compatible error:", err);
      return { text: "", sources: [] as ChatSource[], error: mapAiError(err, false) };
    }
  });
