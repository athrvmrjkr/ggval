"use client";

import React from "react";
import { AlertTriangle, Eye, MapPin } from "lucide-react";
import { RealMapCanvas } from "./RealMapCanvas";
import {
  formatAgentName,
  getAbilityIconUrl,
  getAgentIconUrl,
  type MapTransformInfo,
} from "@/lib/assets";
import type { CompactUtilityCluster, FilterState, GameMeta } from "@/lib/types";

interface UtilityRadarViewProps {
  filters: FilterState;
  onSelectMap: (m: string) => void;
  clusters: CompactUtilityCluster[];
  gamesMeta: GameMeta[];
  mapTransforms: Record<string, MapTransformInfo>;
  abilityManifest: Record<string, { icon: string }>;
  totalSampledRounds: number;
  loadingClusters: boolean;
}

export function UtilityRadarView({
  filters,
  onSelectMap,
  clusters,
  gamesMeta,
  mapTransforms,
  abilityManifest,
  totalSampledRounds,
  loadingClusters,
}: UtilityRadarViewProps) {
  const [selectedCluster, setSelectedCluster] = React.useState<CompactUtilityCluster | null>(null);
  const [showVectors, setShowVectors] = React.useState(true);
  const [showCallouts, setShowCallouts] = React.useState(true);

  const activeMap = React.useMemo(() => {
    if (filters.map !== "all") return filters.map;
    const counts = new Map<string, number>();
    for (const c of clusters) {
      const m = gamesMeta[c.gi]?.map;
      if (m) counts.set(m, (counts.get(m) ?? 0) + c.h);
    }
    let best = "ascent";
    let bestN = -1;
    for (const [m, n] of counts.entries()) {
      if (n > bestN) {
        best = m;
        bestN = n;
      }
    }
    return best;
  }, [filters.map, clusters, gamesMeta]);

  const mapClusters = React.useMemo(
    () => clusters.filter((c) => gamesMeta[c.gi]?.map === activeMap),
    [clusters, gamesMeta, activeMap]
  );

  const availableMaps = React.useMemo(() => {
    const s = new Set<string>();
    for (const c of clusters) {
      const m = gamesMeta[c.gi]?.map;
      if (m) s.add(m);
    }
    return Array.from(s).sort();
  }, [clusters, gamesMeta]);

  const zoneRankings = React.useMemo(() => {
    const agg = new Map<
      string,
      { callout: string; agent: string; abilityId: string; ability: string; hits: number; rounds: number }
    >();
    for (const c of mapClusters) {
      const k = `${c.c}::${c.a}::${c.ab}`;
      const cur = agg.get(k) ?? {
        callout: c.c,
        agent: c.a,
        abilityId: c.ab,
        ability: c.abn,
        hits: 0,
        rounds: 0,
      };
      cur.hits += c.h;
      cur.rounds += c.rc;
      agg.set(k, cur);
    }
    return Array.from(agg.values())
      .sort((a, b) => b.hits - a.hits)
      .slice(0, 8);
  }, [mapClusters]);

  const selectedMeta = selectedCluster ? gamesMeta[selectedCluster.gi] : null;
  const callouts = mapTransforms[activeMap]?.callouts ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(availableMaps.length > 0 ? availableMaps : ["ascent", "lotus", "haven"]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setSelectedCluster(null);
                onSelectMap(m);
              }}
              className={`px-3 py-1 text-xs font-display uppercase rounded-sm border cursor-pointer transition ${
                activeMap === m
                  ? "bg-[#FF4655] border-[#FF4655] text-[#ECE8E1] font-bold"
                  : "bg-[#16222F] border-[rgba(236,232,225,0.12)] text-[#8B97A4] hover:text-[#ECE8E1]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCallouts((v) => !v)}
            className={`px-2.5 py-1 text-xs rounded-sm border cursor-pointer ${
              showCallouts
                ? "bg-[#16222F] border-[rgba(236,232,225,0.28)] text-[#ECE8E1]"
                : "bg-[#0F1923] border-[rgba(236,232,225,0.1)] text-[#8B97A4]"
            }`}
          >
            Callouts: {showCallouts ? "ON" : "OFF"}
          </button>
          <button
            type="button"
            onClick={() => setShowVectors((v) => !v)}
            className={`px-2.5 py-1 text-xs rounded-sm border flex items-center gap-1.5 cursor-pointer ${
              showVectors
                ? "bg-[#00AEEF]/15 border-[#00AEEF]/50 text-[#00AEEF]"
                : "bg-[#0F1923] border-[rgba(236,232,225,0.1)] text-[#8B97A4]"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Range Arrows: {showVectors ? "ON" : "OFF"}
          </button>
        </div>
      </div>

      {loadingClusters ? (
        <div className="p-12 text-center border border-[rgba(236,232,225,0.12)] bg-[#16222F]/70 font-mono-num text-sm text-[#8B97A4]">
          Loading VALORANT utility data...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7">
            <RealMapCanvas
              mapName={activeMap}
              callouts={callouts}
              showCallouts={showCallouts}
              clusters={mapClusters}
              abilityManifest={abilityManifest}
              selectedCluster={selectedCluster}
              onSelectCluster={setSelectedCluster}
              showVectors={showVectors}
              mode="utility"
              maxPins={26}
            />
          </div>

          <div className="lg:col-span-5 space-y-4">
            {/* Clicked Ability Detail Card */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-3">
              {selectedCluster && selectedMeta ? (
                <>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <img
                        src={
                          getAbilityIconUrl(selectedCluster.ab, selectedCluster.a, abilityManifest) ??
                          getAgentIconUrl(selectedCluster.a)
                        }
                        alt={selectedCluster.abn}
                        className="w-10 h-10 rounded-full border-2 border-[#00AEEF] bg-[#0F1923] p-1 object-contain"
                      />
                      <div>
                        <div className="text-base font-display uppercase font-bold text-[#ECE8E1]">
                          {selectedCluster.abn} {selectedCluster.ult ? "★ ULT" : ""}
                        </div>
                        <div className="text-xs text-[#8B97A4] flex items-center gap-1.5">
                          <img
                            src={getAgentIconUrl(selectedCluster.a)}
                            alt={selectedCluster.a}
                            className="w-4 h-4 rounded-full"
                          />
                          {selectedCluster.p} ({formatAgentName(selectedCluster.a)}) · @{" "}
                          <strong className="text-[#ECE8E1]">{selectedCluster.c}</strong>
                        </div>
                      </div>
                    </div>
                    <div className="text-right font-mono-num">
                      <div className="text-lg font-bold text-[#FF4655]">{selectedCluster.h}x</div>
                      <div className="text-[11px] text-[#8B97A4]">{selectedCluster.rc} rounds</div>
                    </div>
                  </div>

                  <div className="text-xs text-[#8B97A4] bg-[#0F1923] p-2.5 rounded-sm space-y-1">
                    <div>
                      <span className="text-[#ECE8E1] font-medium">{selectedCluster.t}</span> ·{" "}
                      {selectedCluster.s.toUpperCase()} · {selectedCluster.tb}
                    </div>
                    <div>
                      {selectedMeta.matchup} ({selectedMeta.event})
                    </div>
                  </div>

                  {selectedCluster.lr && (
                    <div className="flex items-center gap-2 text-[11px] text-[#F59E0B] bg-[#F59E0B]/10 px-2.5 py-1.5 rounded-sm">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      1 Hz VCT Americas 2025 sampling (approximate micro-coordinates)
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-2.5 text-xs text-[#8B97A4]">
                  <MapPin className="w-4 h-4 text-[#00AEEF] shrink-0" />
                  <span>
                    Showing top 26 utility hotspots on {activeMap.toUpperCase()}. Filter by Match or Agent above, or click any ability icon for details.
                  </span>
                </div>
              )}
            </div>

            {/* Clean Setup Frequency List */}
            <div className="bg-[#16222F] border border-[rgba(236,232,225,0.14)] rounded-sm p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-display uppercase tracking-widest text-[#ECE8E1]">
                  Top {activeMap.toUpperCase()} Utility Placements
                </h3>
                <span className="text-[11px] font-mono-num text-[#8B97A4]">
                  {totalSampledRounds} rounds
                </span>
              </div>

              {zoneRankings.length === 0 ? (
                <p className="text-xs text-[#8B97A4]">
                  No utility casts match the current filters on {activeMap.toUpperCase()}.
                </p>
              ) : (
                <div className="space-y-2">
                  {zoneRankings.map((zr) => {
                    const icon =
                      getAbilityIconUrl(zr.abilityId, zr.agent, abilityManifest) ??
                      getAgentIconUrl(zr.agent);
                    return (
                      <div
                        key={`${zr.callout}-${zr.agent}-${zr.abilityId}`}
                        className="flex items-center justify-between gap-2 bg-[#0F1923] px-3 py-2 rounded-sm"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={icon}
                            alt={zr.ability}
                            className="w-6 h-6 rounded-full border border-[rgba(236,232,225,0.2)] p-0.5 bg-[#16222F] shrink-0 object-contain"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#ECE8E1] truncate">
                              {zr.ability} @ {zr.callout}
                            </div>
                            <div className="text-[11px] text-[#8B97A4] truncate">
                              {formatAgentName(zr.agent)}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono-num text-xs shrink-0">
                          <span className="text-[#ECE8E1] font-bold">{zr.hits}</span>
                          <span className="text-[#8B97A4]"> ({zr.rounds}r)</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
