import { Router } from "express";
import { requireAuth } from "../auth.js";
import { ApiError } from "../errors.js";
import { createUserRateLimiter } from "../rateLimit.js";
import { summarizeTaskSchema, validateBody } from "../validation.js";

const router = Router();
const rateLimit = createUserRateLimiter({ limit: 10, windowMs: 15 * 60 * 1000 });
const providerTimeoutMs = 20_000;

router.use(requireAuth);

export async function summarizeWithProvider({ title, description }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new ApiError(503, "AI_NOT_CONFIGURED", "AI task summaries are not configured.");
  }

  let response;
  try {
    response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(providerTimeoutMs),
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        max_tokens: 120,
        messages: [
          {
            role: "system",
            content: "Write one concise, factual task summary of at most 240 characters. Preserve the requested action and key details. Do not invent details. Return only the summary.",
          },
          {
            role: "user",
            content: `Task title: ${title || "(not provided)"}\nTask description: ${description || "(not provided)"}`,
          },
        ],
      }),
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new ApiError(504, "AI_TIMEOUT", "The AI summary request timed out. Please try again.");
    }
    if (error.name === "TypeError") {
      throw new ApiError(502, "AI_PROVIDER_UNAVAILABLE", "The AI summary service could not be reached.");
    }
    throw error;
  }

  if (!response.ok) {
    throw new ApiError(502, "AI_PROVIDER_ERROR", "The AI summary service could not complete the request.");
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new ApiError(502, "AI_PROVIDER_ERROR", "The AI summary service returned an invalid response.");
  }

  const content = result?.choices?.[0]?.message?.content;
  if (typeof content !== "string") {
    throw new ApiError(502, "AI_PROVIDER_ERROR", "The AI summary service returned an invalid summary.");
  }
  const summary = content.trim();
  if (summary.length === 0 || summary.length > 240) {
    throw new ApiError(502, "AI_PROVIDER_ERROR", "The AI summary service returned an invalid summary.");
  }
  return summary;
}

router.post("/summarize", validateBody(summarizeTaskSchema), rateLimit, async (req, res) => {
  const summary = await summarizeWithProvider(req.validatedBody);
  res.json({ data: { summary } });
});

export default router;
