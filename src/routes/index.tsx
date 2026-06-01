import { createFileRoute } from "@tanstack/react-router";
import PlatformerGame from "@/components/PlatformerGame";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Esmeralda Jump — Retro Platformer" },
      { name: "description", content: "A pixel-art platformer with emerald colors. Run, jump, stomp, collect coins." },
      { property: "og:title", content: "Esmeralda Jump" },
      { property: "og:description", content: "A pixel-art platformer with emerald colors." },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-6 px-4 py-8 bg-background text-foreground">
      <header className="text-center">
        <h1
          className="font-mono text-3xl md:text-5xl font-black tracking-tight"
          style={{
            color: "var(--emerald-glow)",
            textShadow: "3px 3px 0 var(--ground-dark), 6px 6px 0 rgba(0,0,0,0.3)",
          }}
        >
          ESMERALDA JUMP
        </h1>
        <p className="font-mono text-xs md:text-sm mt-2 opacity-80 tracking-widest">
          A RETRO PIXEL PLATFORMER · WORLD 1-1
        </p>
      </header>
      <PlatformerGame />
    </main>
  );
}
