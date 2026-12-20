"use client";

import React from "react";
import { ArrowUpRight, CheckCircle2, ShieldAlert, Swords } from "lucide-react";
import { CATEGORY_STYLE } from "@/lib/maps";
import type { AntiStratInsight, FilterState } from "@/lib/types";

interface AntiStratPlaybookViewProps {
  insights: AntiStratInsight[];
  filters: FilterState;
  onJumpToMap: (mapName: string, side: string, agent: string) => void;
}

export function AntiStratPlaybookView({
  insights,
  filters,
  onJumpToMap,
}: AntiStratPlaybookViewProps) {
  const [catFilter, setCatFilter] = React.useState<string>("all");

  const visible = React.useMemo(() => {
    const filtered =
      catFilter === "all" ? insights : insights.filter((i) => i.category === catFilter);
    return filtered.slice(0, 36);
  }, [insights, catFilter]);

  return (
    <div className="space-y-4">
      {/* Print-only header for Pre-Match Coach Brief PDF */}
      <div className="hidden print-only border-b-2 border-slate-900 pb-3 mb-4">
        <h1 className="text-2xl font-bold uppercase tracking-wider">
          GGVAL // PRE-MATCH TACTICAL COACH BRIEF
        </h1>
        <p className="text-sm text-slate-700">
          Scope: {filters.selfScoutMode ? `Cloud9 Self-Scout (${filters.team})` : filters.team} · Map:{" "}
          {filters.map.toUpperCase()} · Side: {filters.side.toUpperCase()} · Generated from official GRID telemetry
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-[#16222F]/70 border border-[rgba(236,232,225,0.12)] px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-display uppercase tracking-widest text-[#8B97A4] mr-1">
            INSIGHT TYPE:
          </span>
          {[
            { key: "all", label: `All (${insights.length})` },
            { key: "placeable_sentinel", label: "Sentinel Setups" },
            { key: "operator_tendency", label: "Operator / Heavy" },
            { key: "recon", label: "Recon Info" },
            { key: "smoke", label: "Smokes" },
            { key: "stall", label: "Stall / Molly" },
          ].map((btn) => (
            <button
              key={btn.key}
              type="button"
              onClick={() => setCatFilter(btn.key)}
              className={`px-2.5 py-1 text-[11px] font-display uppercase border cursor-pointer ${
                catFilter === btn.key
                  ? "bg-[#FF4655] border-[#FF4655] text-[#ECE8E1] font-bold"
                  : "bg-[#0F1923] border-[rgba(236,232,225,0.12)] text-[#8B97A4] hover:text-[#ECE8E1]"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>

        <div className="text-[11px] font-mono-num text-[#8B97A4]">
          Every recommendation cites exact GRID round sample sizes
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="p-8 text-center border border-[rgba(236,232,225,0.12)] bg-[#16222F] text-sm text-[#8B97A4]">
          No high-frequency tendencies matched your current Team / Map / Side filter. Try selecting{" "}
          <strong className="text-[#ECE8E1]">All Maps</strong> or <strong className="text-[#ECE8E1]">Both Sides</strong>.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((ins) => {
            const isSelf = ins.type === "self_scout_alert";
            const catStyle = CATEGORY_STYLE[ins.category] ?? {
              color: "#FF4655",
              bg: "rgba(255,70,85,0.15)",
              label: "Operator / Weapon",
            };
            const confColor =
              ins.confidence === "high"
                ? "#14B8A6"
                : ins.confidence === "medium"
                  ? "#F59E0B"
                  : "#8B97A4";

            return (
              <article
                key={ins.id}
                className="print-card bg-[#16222F] border border-[rgba(236,232,225,0.14)] p-4 hud-chamfer flex flex-col justify-between gap-3"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-2 py-0.5 text-[10px] font-display uppercase tracking-wider flex items-center gap-1"
                      style={{
                        color: isSelf ? "#00AEEF" : catStyle.color,
                        backgroundColor: isSelf ? "rgba(0,174,239,0.15)" : catStyle.bg,
                      }}
                    >
                      {isSelf ? (
                        <ShieldAlert className="w-3 h-3" />
                      ) : (
                        <Swords className="w-3 h-3" />
                      )}
                      {isSelf ? "Cloud9 Self-Scout" : "Opponent Anti-Strat"} · {ins.map.toUpperCase()} ·{" "}
                      {ins.side.toUpperCase()}
                    </span>

                    <span
                      className="px-2 py-0.5 text-[10px] font-mono-num uppercase border"
                      style={{ borderColor: confColor, color: confColor }}
                    >
                      {ins.confidence} CONF
                    </span>
                  </div>

                  <h3 className="text-sm font-display uppercase font-bold text-[#ECE8E1] tracking-wide">
                    {ins.title}
                  </h3>

                  <p className="text-xs text-[#ECE8E1]/90 leading-relaxed">{ins.claim}</p>

                  <div className="bg-[#0F1923] border border-[rgba(236,232,225,0.1)] p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono-num text-[11px]">
                      <span className="text-[#8B97A4]">VERIFIED SAMPLE:</span>
                      <span className="text-[#14B8A6] font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {ins.evidence}
                      </span>
                    </div>
                  </div>

                  <div className="border-l-2 border-[#00AEEF] pl-3 py-1 text-xs text-[#ECE8E1]/90">
                    <span className="text-[10px] font-display uppercase tracking-widest text-[#00AEEF] block mb-0.5">
                      COACH ACTION / COUNTER-PLAY
                    </span>
                    {ins.counterPlay}
                  </div>
                </div>

                <div className="no-print flex items-center justify-between pt-2 border-t border-[rgba(236,232,225,0.08)]">
                  <span className="text-[11px] font-mono-num text-[#8B97A4]">
                    Zone: {ins.callout}
                  </span>
                  <button
                    type="button"
                    onClick={() => onJumpToMap(ins.map, ins.side, ins.agent)}
                    className="text-[11px] font-display uppercase tracking-wider text-[#00AEEF] hover:text-[#ECE8E1] flex items-center gap-1 cursor-pointer"
                  >
                    Inspect on Radar
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
