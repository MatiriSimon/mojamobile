import { supabase } from "./supabase";

export class EdgeFunctionError extends Error {
  constructor(message: string, readonly details?: unknown) {
    super(message)
    this.name = 'EdgeFunctionError'
  }
}

export async function invokeEdgeFunction<T>(
  name: "create-campaign" | "donate" | "close-campaign" | "donation-status" | "campaign-supporters",
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });

  if (error) {
    let details: unknown
    let message = error.message
    const context = (error as { context?: unknown }).context
    if (context instanceof Response) {
      try {
        const payload = await context.clone().json()
        details = payload
        if (typeof payload?.error === 'string') message = payload.error
      } catch {
        message = error.message
      }
    }
    throw new EdgeFunctionError(message, details)
  }
  if (!data) throw new Error(`The ${name} function returned no data`);

  return data;
}
