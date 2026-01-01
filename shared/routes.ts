import { z } from 'zod';
import { generateHashtagsSchema, searchHistory } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  hashtags: {
    generate: {
      method: 'POST' as const,
      path: '/api/hashtags/generate',
      input: generateHashtagsSchema,
      responses: {
        200: z.custom<{ allTags: string[], categories: { name: string, tags: string[] }[] }>(),
        400: errorSchemas.validation,
        500: errorSchemas.internal,
      },
    },
    history: {
      method: 'GET' as const,
      path: '/api/hashtags/history',
      responses: {
        200: z.array(z.custom<typeof searchHistory.$inferSelect>()),
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
