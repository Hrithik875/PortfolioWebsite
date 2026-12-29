import { createHash } from "crypto";

const TOPICS = ["an AI/ML role", "a research idea", "building something together", "nothing in particular, just hi"];
const reply = (status: number, error?: string) => Response.json({ ok: !error, error }, { status });

/* Counts hits for a key inside a time window (Upstash Redis REST). */
async function hit(key: string, seconds: number): Promise<number> {
  const res = await fetch(`${process.env.UPSTASH_REDIS_REST_URL}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` },
    body: JSON.stringify([["SET", key, 0, "EX", seconds, "NX"], ["INCR", key]]),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("rate limit store unavailable");
  const count = (await res.json())?.[1]?.result;
  // Fail closed: a Redis error must not silently switch the rate limit off.
  if (typeof count !== "number") throw new Error("rate limit store unavailable");
  return count;
}

export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    if (!origin || new URL(origin).host !== req.headers.get("host")) return reply(403, "Not allowed.");

    const raw = await req.text();
    if (raw.length > 8000) return reply(413, "That note is too long.");
    const b = JSON.parse(raw);
    if (b.website) return reply(200); // honeypot: only bots fill it

    const name = String(b.name ?? "").trim();
    const email = String(b.email ?? "").trim();
    const message = String(b.message ?? "").trim();
    const topic = Number.isInteger(b.topic) ? TOPICS[b.topic] : undefined;
    if (!name || name.length > 80 || email.length > 120 || !/^\S+@\S+\.\S+$/.test(email) || !message || message.length > 1000 || !topic)
      return reply(400, "Please check the fields and try again.");

    /* 3 notes per visitor per hour, 20 per day from everyone combined. */
    const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
    const id = createHash("sha256").update(ip).digest("hex").slice(0, 24);
    if ((await hit(`note:ip:${id}`, 3600)) > 3) return reply(429, "Too many notes. Try again in an hour, or email me.");
    if ((await hit("note:all", 86400)) > 20) return reply(429, "The note box is full for today. Please email me.");

    const sent = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: process.env.TELEGRAM_CHAT_ID,
        text: `New portfolio note\n\nHi Hrithik, I’m ${name}. I’d like to talk about ${topic}. You can reach me at ${email}.\n\n${message}`,
        link_preview_options: { is_disabled: true },
      }),
    });
    if (!sent.ok) throw new Error("telegram failed");
    return reply(200);
  } catch {
    return reply(500, "Couldn’t send that. Please email me instead.");
  }
}