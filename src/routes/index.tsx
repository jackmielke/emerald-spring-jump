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
    <main className="relative min-h-screen flex flex-col items-center justify-start md:justify-center gap-5 md:gap-10 px-3 py-5 md:px-4 md:py-10 bg-[#02140e] text-foreground overflow-hidden">
      {/* Animated pixel background */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-20">
        <div
          className="absolute inset-0"
          style={{ background: "radial-gradient(circle at 50% 50%, #10b981 0%, transparent 70%)" }}
        />
        <div
          className="absolute inset-0 opacity-30 animate-[gridDrift_60s_linear_infinite]"
          style={{
            backgroundImage:
              "linear-gradient(#10b981 1px, transparent 1px), linear-gradient(90deg, #10b981 1px, transparent 1px)",
            backgroundSize: "40px 40px",
          }}
        />
      </div>

      <header className="relative z-10 text-center px-2 max-w-full">
        <h1
          className="text-[#54d38a] text-xl sm:text-3xl md:text-5xl font-bold tracking-tighter mb-2 md:mb-4 leading-tight break-words"
          style={{
            fontFamily: "'Press Start 2P', ui-monospace, monospace",
            textShadow: "0 4px 0 #064e3b, 0 8px 0 rgba(0,0,0,0.35)",
          }}
        >
          ESMERALDA JUMP
        </h1>
        <div
          className="flex flex-wrap items-center justify-center gap-2 md:gap-4 text-[#54d38a]/80 uppercase tracking-[0.15em] md:tracking-[0.2em] text-[9px] md:text-xs"
          style={{ fontFamily: "'Silkscreen', sans-serif" }}
        >
          <span>A Retro Pixel Platformer</span>
          <span className="w-1.5 h-1.5 bg-[#54d38a] rotate-45" />
          <span>World 1-1</span>
        </div>
      </header>

      <div className="relative z-10 w-full flex justify-center">
        <PlatformerGame />
      </div>

      <style>{`
        @keyframes gridDrift {
          from { background-position: 0 0, 0 0; }
          to { background-position: 400px 400px, 400px 400px; }
        }
      `}</style>
    </main>
  );
}
