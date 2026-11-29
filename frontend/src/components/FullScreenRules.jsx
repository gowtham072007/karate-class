import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Minimize2, ShieldAlert, ChevronLeft, ChevronRight, Play, Pause } from "lucide-react";

export default function FullScreenRules({ open, onClose, rules = [], academyName = "Karate Academy" }) {
  const [fontSize, setFontSize] = useState("lg"); // md | lg | xl
  const [mode, setMode] = useState("grid"); // grid | spotlight
  const [spotIdx, setSpotIdx] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);

  const activeRules = rules.filter((r) => r.is_active !== 0 && r.is_active !== false);

  useEffect(() => {
    if (!open) return;
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
    const handleKey = (e) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowRight" && activeRules.length > 0) {
        setSpotIdx((prev) => (prev + 1) % activeRules.length);
      } else if (e.key === "ArrowLeft" && activeRules.length > 0) {
        setSpotIdx((prev) => (prev - 1 + activeRules.length) % activeRules.length);
      }
    };
    const handleFsChange = () => {
      if (!document.fullscreenElement && open) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => {
      window.removeEventListener("keydown", handleKey);
      document.removeEventListener("fullscreenchange", handleFsChange);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [open, onClose, activeRules.length]);

  useEffect(() => {
    if (!open || mode !== "spotlight" || !autoPlay || activeRules.length <= 1) return;
    const timer = setInterval(() => {
      setSpotIdx((prev) => (prev + 1) % activeRules.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [open, mode, autoPlay, activeRules.length]);

  if (!open) return null;

  const titleSizes = {
    md: "text-xl md:text-2xl",
    lg: "text-2xl md:text-3xl",
    xl: "text-3xl md:text-4xl",
  };
  const descSizes = {
    md: "text-base md:text-lg",
    lg: "text-lg md:text-xl",
    xl: "text-xl md:text-2xl",
  };

  const currentSpot = activeRules[spotIdx % Math.max(activeRules.length, 1)];

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-zinc-950 text-white flex flex-col overflow-hidden select-none">
      {/* Subtle Crimson Top Bar */}
      <div className="h-2 w-full bg-gradient-to-r from-red-700 via-red-500 to-red-700 shrink-0" />

      {/* Header */}
      <header className="px-6 md:px-12 py-5 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-4 bg-black/50">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-red-600 flex items-center justify-center shadow-lg shadow-red-600/30">
            <ShieldAlert className="w-7 h-7 text-white" />
          </div>
          <div>
            <p className="text-xs md:text-sm font-bold tracking-[0.25em] text-red-500 uppercase">
              {academyName}
            </p>
            <h1 className="text-2xl md:text-4xl font-black tracking-tight text-white">
              DOJO CLASS RULES &amp; CODE OF CONDUCT
            </h1>
          </div>
        </div>

        {/* Display Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-1">
            {["md", "lg", "xl"].map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontSize(sz)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase cursor-pointer transition-colors ${
                  fontSize === sz
                    ? "bg-red-600 text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {sz === "md" ? "Standard" : sz === "lg" ? "Large" : "Jumbo"}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setMode("grid")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                mode === "grid" ? "bg-white text-zinc-950" : "text-zinc-400 hover:text-white"
              }`}
            >
              All Rules Wall
            </button>
            <button
              type="button"
              onClick={() => setMode("spotlight")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                mode === "spotlight" ? "bg-white text-zinc-950" : "text-zinc-400 hover:text-white"
              }`}
            >
              Spotlight Mode
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-red-600 text-white text-sm font-bold transition-colors cursor-pointer"
          >
            <Minimize2 className="w-4 h-4" />
            Exit (ESC)
          </button>
        </div>
      </header>

      {/* Main Wall Body */}
      <main className="flex-1 overflow-y-auto px-6 md:px-12 py-8">
        {activeRules.length === 0 ? (
          <div className="h-full flex items-center justify-center text-2xl text-zinc-400 font-semibold">
            No Data Available
          </div>
        ) : mode === "grid" ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-7xl mx-auto">
            {activeRules.map((rule) => (
              <div
                key={rule.id}
                className="rounded-3xl bg-zinc-900/90 border-2 border-zinc-800 p-6 md:p-8 flex items-start gap-6 shadow-2xl"
              >
                <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-red-600 text-white font-black text-3xl md:text-4xl flex items-center justify-center shrink-0 shadow-lg shadow-red-600/30">
                  {rule.rule_number}
                </div>
                <div className="min-w-0">
                  <span className="inline-block text-xs font-bold uppercase tracking-widest text-red-400 mb-1.5">
                    {rule.category}
                  </span>
                  <h2 className={`${titleSizes[fontSize]} font-black text-white leading-tight`}>
                    {rule.title}
                  </h2>
                  <p className={`${descSizes[fontSize]} text-zinc-200 mt-3 leading-relaxed font-medium`}>
                    {rule.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center max-w-5xl mx-auto text-center">
            <div className="w-24 h-24 rounded-3xl bg-red-600 text-white font-black text-5xl flex items-center justify-center mb-6 shadow-2xl shadow-red-600/40">
              {currentSpot.rule_number}
            </div>
            <span className="text-sm md:text-base font-bold uppercase tracking-[0.25em] text-red-400 mb-3">
              {currentSpot.category} • Rule {(spotIdx % activeRules.length) + 1} of {activeRules.length}
            </span>
            <h2 className="text-4xl md:text-6xl font-black text-white leading-tight">
              {currentSpot.title}
            </h2>
            <p className="text-2xl md:text-3xl text-zinc-200 mt-6 leading-relaxed max-w-4xl font-medium">
              {currentSpot.description}
            </p>

            <div className="flex items-center gap-4 mt-10">
              <button
                type="button"
                onClick={() =>
                  setSpotIdx((prev) => (prev - 1 + activeRules.length) % activeRules.length)
                }
                className="p-3 rounded-xl bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={() => setAutoPlay((v) => !v)}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 text-sm font-bold cursor-pointer"
              >
                {autoPlay ? <Pause className="w-4 h-4 text-red-500" /> : <Play className="w-4 h-4 text-emerald-400" />}
                {autoPlay ? "Pause Rotation" : "Auto Rotate"}
              </button>
              <button
                type="button"
                onClick={() => setSpotIdx((prev) => (prev + 1) % activeRules.length)}
                className="p-3 rounded-xl bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="px-6 md:px-12 py-3 border-t border-zinc-800 bg-black/60 flex items-center justify-between text-xs md:text-sm text-zinc-400 font-semibold">
        <span>RESPECT • DISCIPLINE • PERSEVERANCE • HONOR</span>
        <span>OSS!</span>
      </footer>
    </div>,
    document.body
  );
}
