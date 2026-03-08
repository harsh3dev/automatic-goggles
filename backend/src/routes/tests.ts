import { Router, Request, Response } from "express";
import { z } from "zod";
import crypto from "crypto";
import { buildGeneratePrompt, buildExecutePrompt, TestFlow } from "../prompts";

export const testsRouter = Router();

const TINYFISH_SSE_URL =
  "https://agent.tinyfish.ai/v1/automation/run-sse";

const generateSchema = z.object({
  url: z.string().url("A valid URL is required"),
  featureDescription: z
    .string()
    .min(5, "Feature description must be at least 5 characters")
    .max(2000),
});

const flowSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["happy", "boundary", "negative", "invalid"]),
  description: z.string(),
  instruction: z.string(),
});

const runSchema = z.object({
  url: z.string().url("A valid URL is required"),
  flows: z.array(flowSchema).min(1).max(8),
});

function getApiKey(): string {
  const key = process.env.TINYFISH_API_KEY;
  if (!key) {
    throw new Error("TINYFISH_API_KEY is not configured");
  }
  return key;
}

function sendSSE(res: Response, data: Record<string, unknown>): void {
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

/**
 * Collects the full Tinyfish SSE stream and returns the accumulated raw text.
 * Also sends progress events to the client so the UI shows activity.
 */
async function collectTinyfishStream(
  goal: string,
  url: string,
  res: Response | null
): Promise<string> {
  const apiKey = getApiKey();
  const sessionId = crypto.randomUUID();

  console.log(`[tinyfish] Starting run with session_id=${sessionId}`);

  const tinyfishRes = await fetch(TINYFISH_SSE_URL, {
    method: "POST",
    headers: {
      "X-API-Key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url, goal, session_id: sessionId }),
  });

  if (!tinyfishRes.ok || !tinyfishRes.body) {
    const errorText = await tinyfishRes.text().catch(() => "Unknown error");
    throw new Error(`Tinyfish API error (${tinyfishRes.status}): ${errorText}`);
  }

  const reader = (tinyfishRes.body as ReadableStream<Uint8Array>).getReader();
  const decoder = new TextDecoder();
  let fullText = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunk = decoder.decode(value, { stream: true });
    fullText += chunk;

    if (res) {
      sendSSE(res, { type: "progress", chunk });
    }
  }

  return fullText;
}

/**
 * Extracts a JSON object from the accumulated Tinyfish SSE text.
 * Tinyfish SSE sends `data:` lines with JSON payloads. The final result
 * JSON is embedded within those payloads. We try multiple strategies:
 *  1. Parse each `data:` line's content field for the target JSON
 *  2. Concatenate all text content and find JSON within it
 *  3. Greedy match the last JSON block in the raw text
 */
function extractJSONFromSSE<T>(raw: string): T | null {
  const lines = raw.split("\n");
  const dataPayloads: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("data:")) {
      dataPayloads.push(trimmed.slice(5).trim());
    }
  }

  // Strategy 1: Check if any data line is itself the target JSON
  for (const payload of dataPayloads) {
    try {
      const parsed = JSON.parse(payload);
      if (typeof parsed === "object" && parsed !== null) {
        // Check if this payload looks like our target schema (has flows or verdict)
        if (parsed.flows || parsed.understanding || parsed.verdict) {
          return parsed as T;
        }
        // Check nested: Tinyfish may wrap content in { result: "..." } or { content: "..." }
        const nested = parsed.result ?? parsed.content ?? parsed.data ?? parsed.output;
        if (typeof nested === "string") {
          try {
            const innerParsed = JSON.parse(nested);
            if (innerParsed.flows || innerParsed.understanding || innerParsed.verdict) {
              return innerParsed as T;
            }
          } catch { /* not JSON, continue */ }
        }
        if (typeof nested === "object" && nested !== null) {
          if (nested.flows || nested.understanding || nested.verdict) {
            return nested as T;
          }
        }
      }
    } catch { /* not valid JSON, continue */ }
  }

  // Strategy 2: Concatenate all data payloads and look for JSON
  const allPayloads = dataPayloads.join(" ");
  const jsonInPayloads = findLastJSON(allPayloads);
  if (jsonInPayloads) {
    try {
      return JSON.parse(jsonInPayloads) as T;
    } catch { /* continue */ }
  }

  // Strategy 3: Find the last complete JSON block in the raw text
  const jsonInRaw = findLastJSON(raw);
  if (jsonInRaw) {
    try {
      return JSON.parse(jsonInRaw) as T;
    } catch { /* continue */ }
  }

  return null;
}

/**
 * Finds the last balanced top-level JSON object in a string.
 * Uses brace counting rather than a greedy regex to handle nested objects.
 */
function findLastJSON(text: string): string | null {
  let lastStart = -1;
  let lastEnd = -1;

  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === "}") {
      let depth = 0;
      let inString = false;
      let escape = false;

      for (let j = i; j >= 0; j--) {
        const ch = text[j];

        if (escape) {
          escape = false;
          continue;
        }

        if (ch === "\\" && inString) {
          escape = true;
          continue;
        }

        if (ch === '"') {
          inString = !inString;
          continue;
        }

        if (inString) continue;

        if (ch === "}") depth++;
        if (ch === "{") depth--;

        if (depth === 0) {
          const candidate = text.slice(j, i + 1);
          try {
            JSON.parse(candidate);
            lastStart = j;
            lastEnd = i + 1;
            return candidate;
          } catch {
            break;
          }
        }
      }
    }
  }

  if (lastStart >= 0) {
    return text.slice(lastStart, lastEnd);
  }
  return null;
}

testsRouter.post("/generate-tests", async (req: Request, res: Response) => {
  const parsed = generateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      issues: parsed.error.issues.map((i) => i.message),
    });
    return;
  }

  const { url, featureDescription } = parsed.data;
  const goal = buildGeneratePrompt(url, featureDescription);

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  sendSSE(res, { type: "generating" });

  try {
    const rawStream = await collectTinyfishStream(goal, url, res);

    console.log("[generate-tests] Raw stream length:", rawStream.length);
    console.log("[generate-tests] Raw stream (last 2000 chars):", rawStream.slice(-2000));

    const result = extractJSONFromSSE<{
      understanding?: { goal: string; actions: string[]; expectedResult: string };
      flows?: Array<{
        id: string;
        name: string;
        type: string;
        description: string;
        instruction: string;
      }>;
    }>(rawStream);

    if (result?.flows?.length) {
      sendSSE(res, { type: "result", data: result });
    } else {
      console.error("[generate-tests] Could not extract JSON. Raw dump:", rawStream.slice(0, 3000));
      sendSSE(res, {
        type: "error",
        message: "Could not parse test flows from the AI response.",
        rawPreview: rawStream.slice(-1500),
      });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "An unexpected error occurred";
    sendSSE(res, { type: "error", message });
  } finally {
    res.end();
  }
});

testsRouter.post("/run-tests", async (req: Request, res: Response) => {
  const parsed = runSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Validation failed",
      issues: parsed.error.issues.map((i) => i.message),
    });
    return;
  }

  const { url, flows } = parsed.data;

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  sendSSE(res, { type: "run_started", totalFlows: flows.length });

  for (let i = 0; i < flows.length; i++) {
    const flow = flows[i] as TestFlow;

    sendSSE(res, {
      type: "flow_started",
      flowId: flow.id,
      flowName: flow.name,
      index: i,
    });

    const goal = buildExecutePrompt(url, flow);

    try {
      const rawStream = await collectTinyfishStream(goal, url, null);

      console.log(`[run-tests] Flow ${flow.id} raw length:`, rawStream.length);

      const result = extractJSONFromSSE<{
        flowId?: string;
        flowName?: string;
        verdict?: string;
        observations?: string;
        reason?: string;
      }>(rawStream);

      if (result?.verdict) {
        sendSSE(res, {
          type: "flow_result",
          flowId: flow.id,
          flowName: flow.name,
          verdict: result.verdict,
          observations: result.observations ?? "",
          reason: result.reason ?? "",
        });
      } else {
        sendSSE(res, {
          type: "flow_result",
          flowId: flow.id,
          flowName: flow.name,
          verdict: "INCONCLUSIVE",
          observations: "Could not parse verdict from AI response",
          reason: rawStream.slice(-500),
        });
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred";
      sendSSE(res, {
        type: "flow_result",
        flowId: flow.id,
        flowName: flow.name,
        verdict: "INCONCLUSIVE",
        observations: "Error executing flow",
        reason: message,
      });
    }
  }

  sendSSE(res, { type: "run_complete" });
  res.end();
});
