import { db } from "./db";
import { searchHistory, type InsertSearchHistory, type SearchHistory } from "@shared/schema";
import { desc } from "drizzle-orm";

export interface IStorage {
  createSearchHistory(entry: InsertSearchHistory): Promise<SearchHistory>;
  getSearchHistory(): Promise<SearchHistory[]>;
}

export class DatabaseStorage implements IStorage {
  async createSearchHistory(entry: InsertSearchHistory): Promise<SearchHistory> {
    const [result] = await db
      .insert(searchHistory)
      .values(entry)
      .returning();
    return result;
  }

  async getSearchHistory(): Promise<SearchHistory[]> {
    return await db
      .select()
      .from(searchHistory)
      .orderBy(desc(searchHistory.createdAt))
      .limit(50);
  }
}

export const storage = new DatabaseStorage();
