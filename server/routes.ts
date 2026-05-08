import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import type { WebsiteStatusResult } from "@shared/schema";
import { z } from "zod";
import OpenAI from "openai";
import { lookup } from "node:dns/promises";
import net from "node:net";

const CHECK_TIMEOUT_MS = 10_000;
const USER_AGENT = "IsItDownBot/1.0 (+https://example.com)";

function normalizeUrl(input: string): URL {
  const trimmed = input.trim();
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return new URL(withScheme);
}

function isPrivateIp(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split(".").map(Number);
    if (parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return true;
    const [a, b] = parts;
    if (a === 10) return true;
    if (a === 127) return true;
    if (a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true; // multicast + reserved
    return false;
  }
  if (family === 6) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) return true;
    if (lower.startsWith("::ffff:")) return isPrivateIp(lower.slice(7));
    return false;
  }
  return true;
}

async function probeUrl(rawUrl: string): Promise<WebsiteStatusResult> {
  const checkedAt = new Date().toISOString();
  let parsed: URL;
  try {
    parsed = normalizeUrl(rawUrl);
  } catch {
    return {
      url: rawUrl,
      finalUrl: rawUrl,
      isUp: false,
      httpStatus: null,
      statusText: null,
      responseTimeMs: 0,
      checkedAt,
      error: "Invalid URL",
    };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return {
      url: rawUrl,
      finalUrl: parsed.toString(),
      isUp: false,
      httpStatus: null,
      statusText: null,
      responseTimeMs: 0,
      checkedAt,
      error: "Only http and https URLs are supported",
    };
  }

  const hostname = parsed.hostname;
  if (!hostname || hostname === "localhost") {
    return {
      url: rawUrl,
      finalUrl: parsed.toString(),
      isUp: false,
      httpStatus: null,
      statusText: null,
      responseTimeMs: 0,
      checkedAt,
      error: "Refusing to check local or empty host",
    };
  }

  try {
    const resolved = await lookup(hostname, { all: true });
    if (resolved.some((r) => isPrivateIp(r.address))) {
      return {
        url: rawUrl,
        finalUrl: parsed.toString(),
        isUp: false,
        httpStatus: null,
        statusText: null,
        responseTimeMs: 0,
        checkedAt,
        error: "Refusing to check private or reserved address",
      };
    }
  } catch {
    return {
      url: rawUrl,
      finalUrl: parsed.toString(),
      isUp: false,
      httpStatus: null,
      statusText: null,
      responseTimeMs: 0,
      checkedAt,
      error: "DNS lookup failed",
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  const start = Date.now();
  try {
    const response = await fetch(parsed.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: { "User-Agent": USER_AGENT, Accept: "*/*" },
    });
    const elapsed = Date.now() - start;
    return {
      url: rawUrl,
      finalUrl: response.url || parsed.toString(),
      isUp: response.status >= 200 && response.status < 400,
      httpStatus: response.status,
      statusText: response.statusText || null,
      responseTimeMs: elapsed,
      checkedAt,
      error: null,
    };
  } catch (err) {
    const elapsed = Date.now() - start;
    const aborted = (err as Error)?.name === "AbortError";
    return {
      url: rawUrl,
      finalUrl: parsed.toString(),
      isUp: false,
      httpStatus: null,
      statusText: null,
      responseTimeMs: elapsed,
      checkedAt,
      error: aborted ? `Timed out after ${CHECK_TIMEOUT_MS}ms` : (err as Error).message || "Request failed",
    };
  } finally {
    clearTimeout(timer);
  }
}

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
  app.post(api.hashtags.generate.path, async (req, res) => {
    try {
      const input = api.hashtags.generate.input.parse(req.body);
      
      const prompt = `Generate 30 high-performing, relevant Instagram hashtags for the keyword: "${input.keyword}".
      Return a JSON object with two fields:
      1. "allTags": a simple array of all 30 hashtags.
      2. "categories": an array of objects, each with "name" (e.g., "Best Match", "High Volume", "Niche/Low Competition") and "tags" (array of strings).
      Ensure the response is valid JSON.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5.1",
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" },
      });

      const content = response.choices[0].message.content;
      if (!content) {
        throw new Error("No content received from AI");
      }

      const parsed = JSON.parse(content);
      
      // Save to history
      await storage.createSearchHistory({
        keyword: input.keyword,
        results: parsed,
      });

      res.json(parsed);

    } catch (err) {
      console.error("Error generating hashtags:", err);
      if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      } else {
        res.status(500).json({ message: "Failed to generate hashtags" });
      }
    }
  });

  app.get(api.hashtags.history.path, async (req, res) => {
    try {
      const history = await storage.getSearchHistory();
      res.json(history);
    } catch (err) {
      console.error("Error fetching history:", err);
      res.status(500).json({ message: "Failed to fetch history" });
    }
  });

  app.post(api.website.check.path, async (req, res) => {
    try {
      const input = api.website.check.input.parse(req.body);
      const result = await probeUrl(input.url);
      res.json(result);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join("."),
        });
      } else {
        console.error("Error checking website:", err);
        res.status(500).json({ message: "Failed to check website" });
      }
    }
  });

  return httpServer;
}
