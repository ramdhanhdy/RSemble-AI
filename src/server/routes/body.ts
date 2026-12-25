import type { Context } from "hono";
import type { Effort } from "../../shared/types.ts";
import { UserError } from "../user-error.ts";

export type Body = Record<string, unknown>;

export async function readBody(c: Context): Promise<Body> {
  const body: unknown = await c.req.json().catch(() => undefined);
  if (typeof body !== "object" || body === null) throw new UserError("The request could not be read.");
  return body as Body;
}

export const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

export function effortOf(value: unknown): Effort {
  if (value === "default" || value === "low" || value === "medium" || value === "high") return value;
  throw new UserError("Choose an effort from the list.");
}

export function found<T>(item: T | undefined, what: string): T {
  if (item === undefined) throw new UserError(`${what} was not found.`, 404);
  return item;
}
