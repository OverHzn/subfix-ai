import Groq from "groq-sdk";
import OpenAI from "openai";

export type AIRole = "system" | "user" | "assistant";
export interface AIMessage {
  role: AIRole;
  content: string;
}

export interface AIChatOptions {
  messages: AIMessage[];
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface AIChatResult {
  text: string;
  provider: "groq" | "openai";
  model: string;
}

const GROQ_KEY = process.env.GROQ_API_KEY ?? "";
const GROQ_MODEL = process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile";
const OPENAI_KEY = process.env.OPENAI_API_KEY ?? "";
const OPENAI_MODEL = process.env.OPENAI_MODEL ?? "gpt-4o-mini";

let groqClient: Groq | null = null;
let openAiClient: OpenAI | null = null;

function getGroq(): Groq | null {
  if (!GROQ_KEY) return null;
  if (!groqClient) groqClient = new Groq({ apiKey: GROQ_KEY });
  return groqClient;
}
function getOpenAi(): OpenAI | null {
  if (!OPENAI_KEY) return null;
  if (!openAiClient) openAiClient = new OpenAI({ apiKey: OPENAI_KEY });
  return openAiClient;
}

export function aiConfigured(): { groq: boolean; openai: boolean } {
  return { groq: !!GROQ_KEY, openai: !!OPENAI_KEY };
}

export async function aiChat(opts: AIChatOptions): Promise<AIChatResult> {
  const groq = getGroq();
  if (groq) {
    try {
      const r = await groq.chat.completions.create(
        {
          model: GROQ_MODEL,
          messages: opts.messages.map((m) => ({ role: m.role, content: m.content })),
          temperature: opts.temperature ?? 0.3,
          max_tokens: opts.maxTokens ?? 4000,
          stream: false,
        },
        { signal: opts.signal }
      );
      const text = r.choices[0]?.message?.content ?? "";
      if (text) return { text, provider: "groq", model: GROQ_MODEL };
      throw new Error("Empty Groq response");
    } catch (err) {
      if (!getOpenAi()) throw err;
      // Fall through to OpenAI fallback
      console.warn("[ai] Groq failed, falling back to OpenAI:", (err as Error).message);
    }
  }

  const oa = getOpenAi();
  if (!oa) {
    throw new Error(
      "No AI provider configured. Set GROQ_API_KEY (or OPENAI_API_KEY) in .env.local"
    );
  }
  const r = await oa.chat.completions.create(
    {
      model: OPENAI_MODEL,
      messages: opts.messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: opts.temperature ?? 0.3,
      max_tokens: opts.maxTokens ?? 4000,
    },
    { signal: opts.signal }
  );
  const text = r.choices[0]?.message?.content ?? "";
  return { text, provider: "openai", model: OPENAI_MODEL };
}
