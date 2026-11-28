import { supabase } from "./supabase";

export async function invokeEdgeFunction<T>(
  name: "create-campaign" | "donate" | "close-campaign",
  body: Record<string, unknown>,
): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body });

  if (error) throw error;
  if (!data) throw new Error(`The ${name} function returned no data`);

  return data;
}
