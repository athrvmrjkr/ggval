"use client";

import React from "react";
import { ArrowUpRight, CheckCircle2, ShieldAlert, Swords } from "lucide-react";
import { CATEGORY_STYLE, formatAgentName, getAgentIconUrl } from "@/lib/assets";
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
    return filtered.slice(0, 30);
  }, [insights, catFilter]);

  return (
    <div className="space-y-4">
      <div className="hidden print-only border-b-2 border-slate-900 pb-3 mb-4">
        <h1 className="text-2xl font-bold uppercase tracking-wider">
          GGVAL // PRE-MATCH TACTICAL COACH BRIEF
        </h1>
        <p className="text-sm text-slate-700">
          Scope: {filters.selfScoutMode ? `Cloud9 Self-Scout (${filters.team})` : filters.team} · Map:{" "}
          {filters.map.toUpperCase()} · Side: {filters.side.toUpperCase()}
        </p>
      </div>

      <div className="no-print flex flex-wrap items-center gap-1.5">
        {[
          { key: "all", label: `All (${insights.length})` },
          { key: "placeable_sentinel", label: "Sentinel Setups" },
          { key: "operator_tendency", label: "Operator / Heavy" },
          { key: "recon", label: "Recon" },
          { key: "smoke", label: "Smokes" },
          { key: "stall", label: "Stall" },
        ].map((btn) => (
          <button
            key={btn.key}
            type="button"
            onClick={() => setCatFilter(btn.key)}
            className={`px-3 py-1 text-xs font-display uppercase rounded-sm border cursor-pointer ${
              catFilter === btn.key
                ? "bg-[#FF4655] border-[#FF4655] text-[#ECE8E1] font-bold"
                : "bg-[#16222F] border-[rgba(236,232,225,0.12)] text-[#8B97A4] hover:text-[#ECE8E1]"
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="p-8 text-center border border-[rgba(236,232,225,0.12)] bg-[#16222F] text-sm text-[#8B97A4]">
          No high-frequency tendencies matched the current filters.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visible.map((ins) => {
            const isSelf = ins.type === "self_scout_alert";
            const catStyle = CATEGORY_STYLE[ins.category] ?? {
              color: "#FF4655",
              bg: "rgba(255,70,85,0.15)",
            };

            return (
              <article
                key={ins.id}
                className="print-card bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={getAgentIconUrl(ins.agent)}
                        alt={ins.agent}
                        className="w-8 h-8 rounded-full border border-[rgba(236,232,225,0.25)]"
                      />
                      <div>
                        <span
                          className="px-2 py-0.5 text-[10px] font-display uppercase rounded-sm inline-flex items-center gap-1"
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
                          {isSelf ? "Self-Scout" : "Anti-Strat"} · {ins.map.toUpperCase()} ·{" "}
                          {ins.side.toUpperCase()}
                        </span>
                        <h3 className="text-sm font-display uppercase font-bold text-[#ECE8E1] mt-1">
                          {ins.teamName} · {formatAgentName(ins.agent)} ({ins.abilityName}) @ {ins.callout}
                        </h3>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-[#ECE8E1]/90 leading-relaxed">{ins.claim}</p>

                  <div className="text-xs font-mono-num text-[#14B8A6] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {ins.evidence}
                  </div>

                  <div className="border-l-2 border-[#00AEEF] pl-3 py-1 text-xs text-[#ECE8E1]/90">
                    {ins.counterPlay}
                  </div>
                </div>

                <div className="no-print flex items-center justify-end pt-2 border-t border-[rgba(236,232,225,0.08)]">
                  <button
                    type="button"
                    onClick={() => onJumpToMap(ins.map, ins.side, ins.agent)}
                    className="text-xs font-display uppercase text-[#00AEEF] hover:text-[#ECE8E1] flex items-center gap-1 cursor-pointer"
                  >
                    View on Map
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
