// عقد الأكشنات للنسخة المستقلة: نفس تعريفات ومخططات Zod بتاعة المنصة،
// والخدمات (قاعدة بيانات، ملفات، ذكاء اصطناعي، بحث ويب) تنفيذها في runtime.ts.
import type { BunSQLiteDatabase } from "drizzle-orm/bun-sqlite";
import { z } from "zod";
import type * as schema from "./schema";

export { z };

export type Db = BunSQLiteDatabase<typeof schema> & {
  batch(statements: readonly PromiseLike<unknown>[]): Promise<unknown[]>;
};

export interface Ctx {
  db<TSchema = typeof schema>(..._phantom: TSchema[]): Db;
  blobs: {
    put(key: string, bytes: Uint8Array, options?: { contentType?: string }): Promise<void>;
    getUrl(key: string): Promise<string>;
    delete(key: string): Promise<void>;
  };
  invalidateQueries(): void;
  viewer: { isOwner: boolean } | null;
  inference: {
    complete<T>(
      prompt: string,
      options: {
        schema: z.ZodType<T>;
        system?: string;
        images?: { dataBase64: string; mimeType: "image/jpeg" | "image/png" }[];
        timeout_secs?: number;
      },
    ): Promise<T>;
  };
  tool: {
    web_search(query: string): Promise<{
      content: {
        results: Array<{
          title: string;
          url: string | null;
          source: string | null;
          snippet: string | null;
        }>;
      };
    }>;
  };
}

export interface ActionDefinition<
  RequestSchema extends z.ZodTypeAny = z.ZodTypeAny,
  ResponseSchema extends z.ZodTypeAny = z.ZodTypeAny,
> {
  description: string;
  request: RequestSchema;
  response: ResponseSchema;
  handler: (
    ctx: Ctx,
    args: z.infer<RequestSchema>,
  ) => Promise<z.infer<ResponseSchema>>;
}

export function defineAction<
  RequestSchema extends z.ZodTypeAny,
  ResponseSchema extends z.ZodTypeAny,
>(
  definition: ActionDefinition<RequestSchema, ResponseSchema>,
): ActionDefinition<RequestSchema, ResponseSchema> {
  return definition;
}

export type ActionsModule = Record<string, ActionDefinition>;
