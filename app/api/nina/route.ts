import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { NINA_MODEL, ninaEnabled, ninaSystem } from "@/lib/nina";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(1500),
      }),
    )
    .min(1)
    .max(30),
});

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

let client: Anthropic | null = null;

/** Nina's website chat: streams plain text back. 503 {offline:true} when no API key is set. */
export async function POST(req: Request) {
  if (!ninaEnabled()) return json({ offline: true }, 503);

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "Bad request" }, 400);
  // Only the last few turns, and the conversation must start with the visitor.
  let messages = parsed.data.messages.slice(-16);
  while (messages.length && messages[0].role !== "user") messages = messages.slice(1);
  if (!messages.length || messages[messages.length - 1].role !== "user") return json({ error: "Bad request" }, 400);

  const ip = await clientIp();
  const daily = Number(process.env.NINA_DAILY_LIMIT) || 1500;
  const checks = await Promise.all([
    rateLimit(`nina:${ip}`, { limit: 20, windowMs: 10 * 60_000 }),
    rateLimit(`nina-day:${ip}`, { limit: 120, windowMs: 24 * 60 * 60_000 }),
    rateLimit("nina-all", { limit: daily, windowMs: 24 * 60 * 60_000 }),
  ]);
  if (checks.some((c) => !c.ok)) return json({ busy: true }, 429);

  client ??= new Anthropic();
  const system = await ninaSystem();

  const stream = client.beta.messages.stream({
    model: NINA_MODEL,
    max_tokens: 2000,
    output_config: { effort: "low" },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages,
  });

  const enc = new TextEncoder();
  const out = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      let wrote = false;
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            ctrl.enqueue(enc.encode(event.delta.text));
            wrote = true;
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal" || !wrote)
          ctrl.enqueue(enc.encode(wrote ? "" : "Hmm, I can't help with that one — ask me about classes, WRC 2027 or our robot visits!"));
      } catch (e) {
        if (e instanceof Anthropic.RateLimitError) console.warn("[nina] rate limited by API");
        else if (e instanceof Anthropic.APIError) console.error("[nina] API error", e.status, e.message);
        else console.error("[nina]", e);
        ctrl.enqueue(
          enc.encode(
            `${wrote ? "\n\n" : ""}Oops — my circuits got a little tangled. Please try again, or WhatsApp the team and they'll help you right away.`,
          ),
        );
      } finally {
        ctrl.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });

  return new Response(out, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}
