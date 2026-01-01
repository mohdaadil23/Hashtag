import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import OpenAI from "openai";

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

  return httpServer;
}
