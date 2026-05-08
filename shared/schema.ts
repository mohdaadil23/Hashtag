import { pgTable, text, serial, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const searchHistory = pgTable("search_history", {
  id: serial("id").primaryKey(),
  keyword: text("keyword").notNull(),
  results: jsonb("results").notNull(), // Store the entire result object
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertSearchHistorySchema = createInsertSchema(searchHistory).pick({
  keyword: true,
  results: true,
});

export type SearchHistory = typeof searchHistory.$inferSelect;
export type InsertSearchHistory = z.infer<typeof insertSearchHistorySchema>;

// API Types
export const generateHashtagsSchema = z.object({
  keyword: z.string().min(1, "Keyword is required"),
});

export type GenerateHashtagsRequest = z.infer<typeof generateHashtagsSchema>;

export interface HashtagCategory {
  name: string;
  tags: string[];
}

export interface HashtagResult {
  allTags: string[];
  categories: HashtagCategory[];
}

// Website status checker types
export const checkWebsiteSchema = z.object({
  url: z
    .string()
    .min(1, "URL is required")
    .max(2048, "URL is too long")
    .refine((v) => !/\s/.test(v), "URL must not contain spaces"),
});

export type CheckWebsiteRequest = z.infer<typeof checkWebsiteSchema>;

export interface WebsiteStatusResult {
  url: string;
  finalUrl: string;
  isUp: boolean;
  httpStatus: number | null;
  statusText: string | null;
  responseTimeMs: number;
  checkedAt: string;
  error: string | null;
}
