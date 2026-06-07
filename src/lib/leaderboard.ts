import { supabase } from "@/integrations/supabase/client";

export type WorldKey = "meadow" | "aurora" | "lava" | "sky" | "desert" | "ice";

export type Score = {
  id: string;
  world: WorldKey;
  name: string;
  time_ms: number;
  created_at: string;
};

export function formatTime(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) ms = 0;
  const total = Math.floor(ms);
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  return `${minutes}:${seconds.toString().padStart(2, "0")}.${cs.toString().padStart(2, "0")}`;
}

export async function submitScore(world: WorldKey, name: string, timeMs: number): Promise<Score> {
  const cleanName = name.trim().toUpperCase().slice(0, 12) || "AAA";
  const { data, error } = await supabase
    .from("leaderboard")
    .insert({ world, name: cleanName, time_ms: Math.round(timeMs) })
    .select()
    .single();
  if (error) throw error;
  return data as Score;
}

export async function getTopScores(world: WorldKey, limit = 10): Promise<Score[]> {
  const { data, error } = await supabase
    .from("leaderboard")
    .select("*")
    .eq("world", world)
    .order("time_ms", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as Score[];
}