import { NextRequest, NextResponse } from "next/server";

type ChatHistoryItem = { role: "user" | "assistant"; content: string };

type Body = {
  message: string;
  history?: ChatHistoryItem[];
};

function getRateKey(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "unknown";
  return `chat_rate_${ip}`;
}

// In-memory rate limiter per process (aman untuk demo/produksi ringan)
const rateStore = new Map<string, { count: number; resetAt: number }>();

function rateLimit(req: NextRequest) {
  const key = getRateKey(req);
  const now = Date.now();
  const windowMs = 60_000; // 1 menit
  const max = 10; // max 10 requests / window

  const existing = rateStore.get(key);
  if (!existing || now >= existing.resetAt) {
    rateStore.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true };
  }

  if (existing.count >= max) return { ok: false };
  existing.count += 1;
  rateStore.set(key, existing);
  return { ok: true };
}

export async function POST(req: NextRequest) {
  const limited = rateLimit(req);
  if (!limited.ok) {
    return NextResponse.json({ error: "Rate limit" }, { status: 429 });
  }

  const body = (await req.json()) as Body;
  const message = String(body?.message ?? "").trim();
  if (!message) return NextResponse.json({ error: "Message kosong" }, { status: 400 });

  const history = (Array.isArray(body?.history) ? body.history : [])
    .filter((x) => x && typeof x.content === "string")
    .slice(-12);

  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.AI_CHAT_MODEL || "gemini-3.5-flash";


  // Biar makin aman dari error & request menggantung
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25_000);

  if (!apiKey) {
    return NextResponse.json(
      { error: "AI belum dikonfigurasi (GEMINI_API_KEY)" },
      { status: 500 }
    );
  }

  const systemPrompt =
    "You are an AI Assistant for this website. You can answer any user question naturally and helpfully. If users ask about website development, Discord servers, Discord bots, WhatsApp bots, or related services, provide helpful information and politely mention the available services. For all other topics, answer normally like a general AI assistant.";

  // Gemini expects `contents`.
  // role mapping:
  // - user  => role: "user"
  // - assistant => role: "model"
  const contents = [
    { role: "user" as const, parts: [{ text: systemPrompt }] },
    ...history.map((m) => ({
      role: (m.role === "assistant" ? "model" : "user") as "user" | "model",
      parts: [{ text: m.content }],
    })),
    { role: "user" as const, parts: [{ text: message }] },
  ];

  // Non-stream response (generateContent) supaya chat ai pasti jalan dulu
  const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    signal: controller.signal,
    body: JSON.stringify({
      contents,
      generationConfig: {
        temperature: 0.5,
      },
    }),
  });


  if (!response.ok) {
    const text = await response.text().catch(() => "");
    clearTimeout(timeout);
    return NextResponse.json({ error: text || "AI request gagal" }, { status: 500 });
  }

  clearTimeout(timeout);

  const data = (await response.json()) as any;
  const textOut: string =
    data?.candidates?.[0]?.content?.parts
      ?.map((p: any) => (typeof p?.text === "string" ? p.text : ""))
      .join("") ||
    // fallback jika response punya format lain
    (data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "");

  return new NextResponse(String(textOut || ""), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}

