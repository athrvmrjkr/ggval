import type { RoundReplay } from "./types";

export interface CommentaryLine {
  t: number;
  tag: "OPENING" | "UTILITY" | "COMBAT" | "SPIKE" | "VERDICT";
  text: string;
}

export interface RoundAnalysisResult {
  headline: string;
  playerVerdict: string | null;
  highlights: string[];
  timeline: CommentaryLine[];
}

export function analyzeRoundTelemetry(
  replay: RoundReplay,
  focusPlayerId: string | null
): RoundAnalysisResult {
  const timeline: CommentaryLine[] = [];
  const highlights: string[] = [];

  const kills = [...replay.killEvents].sort((a, b) => a.t - b.t);
  const damages = [...(replay.damageEvents ?? [])].sort((a, b) => a.t - b.t);
  const abilities = [...replay.abilityEvents].sort((a, b) => a.t - b.t);

  const firstFramePlayers = replay.frames[0]?.players ?? [];
  const focusPlayer = focusPlayerId
    ? firstFramePlayers.find((p) => p.playerId === focusPlayerId) ?? null
    : null;

  // Opening duel
  if (kills[0]) {
    const k0 = kills[0];
    timeline.push({
      t: Math.round(k0.t),
      tag: "OPENING",
      text: `${k0.killerName} (${k0.killerSide.toUpperCase()}) drew first blood on ${k0.victimName} using ${k0.killerWeapon.toUpperCase()} at T+${Math.round(k0.t)}s.`,
    });
    highlights.push(`First Blood: ${k0.killerName} -> ${k0.victimName} (${k0.killerWeapon})`);
  }

  // Confirmed impactful abilities (damage or kill assist)
  for (const ab of abilities) {
    const hits = ab.affectedPlayers ?? [];
    if (hits.length > 0) {
      const names = hits.map((h) => `${h.playerName} (${h.reason})`).join(", ");
      timeline.push({
        t: Math.round(ab.t),
        tag: "UTILITY",
        text: `${ab.playerName} (${ab.agent.toUpperCase()}) ${ab.isUltimate ? "[ULT] " : ""}${ab.abilityName} @ ${ab.callout} impacted ${names}.`,
      });
    }
  }

  // Major combat & headshots
  const hsEvents = damages.filter((d) => d.hitbox === "head" && d.damage >= 50);
  for (const h of hsEvents.slice(0, 6)) {
    timeline.push({
      t: Math.round(h.t),
      tag: "COMBAT",
      text: `${h.shooterName} landed a ${h.hitbox.toUpperCase()} shot on ${h.victimName} (-${h.damage} HP, ${h.source.toUpperCase()}).`,
    });
  }

  // Spike events
  if (replay.bombPlantedSec !== null) {
    timeline.push({
      t: Math.round(replay.bombPlantedSec),
      tag: "SPIKE",
      text: `Spike planted at T+${Math.round(replay.bombPlantedSec)}s.`,
    });
  }
  if (replay.bombDefusedSec !== null) {
    timeline.push({
      t: Math.round(replay.bombDefusedSec),
      tag: "SPIKE",
      text: `Defenders defused the spike at T+${Math.round(replay.bombDefusedSec)}s.`,
    });
  } else if (replay.bombExplodedSec !== null) {
    timeline.push({
      t: Math.round(replay.bombExplodedSec),
      tag: "SPIKE",
      text: `Spike detonated at T+${Math.round(replay.bombExplodedSec)}s.`,
    });
  }

  // Multi-kills
  const killsByPlayer = new Map<string, number>();
  for (const k of kills) {
    killsByPlayer.set(k.killerName, (killsByPlayer.get(k.killerName) ?? 0) + 1);
  }
  for (const [pname, cnt] of killsByPlayer.entries()) {
    if (cnt >= 2) highlights.push(`${pname}: ${cnt}K round`);
  }

  timeline.sort((a, b) => a.t - b.t);
  timeline.push({
    t: replay.durationSec,
    tag: "VERDICT",
    text: `${(replay.winnerSide || "winning").toUpperCase()} side closed Round ${replay.roundNumber} in ${replay.durationSec}s.`,
  });

  let playerVerdict: string | null = null;
  if (focusPlayer) {
    const pKills = kills.filter((k) => k.killerId === focusPlayer.playerId);
    const pDied = kills.find((k) => k.victimId === focusPlayer.playerId);
    const pDmgDealt = damages
      .filter((d) => d.shooterId === focusPlayer.playerId)
      .reduce((s, d) => s + d.damage, 0);
    const pHeadshots = damages.filter(
      (d) => d.shooterId === focusPlayer.playerId && d.hitbox === "head"
    ).length;
    const pDmgTaken = damages
      .filter((d) => d.victimId === focusPlayer.playerId)
      .reduce((s, d) => s + d.damage, 0);
    const pUtils = abilities.filter((a) => a.playerId === focusPlayer.playerId);
    const pImpacts = pUtils.reduce((s, a) => s + (a.affectedPlayers?.length ?? 0), 0);

    const wonSide = replay.winnerSide === focusPlayer.side;
    const rating =
      pKills.length >= 2 || (pKills.length >= 1 && !pDied && pDmgDealt >= 140)
        ? "HIGH IMPACT"
        : pKills.length === 1 || pDmgDealt >= 100 || pImpacts > 0
          ? "SOLID CONTRIBUTION"
          : pDied && pDmgDealt < 50
            ? "CAUGHT EARLY / LOW VALUE"
            : "SUPPORT / ROTATION ROUND";

    playerVerdict = `${focusPlayer.name} (${focusPlayer.agent.toUpperCase()}, ${focusPlayer.side.toUpperCase()}) — ${rating}: ${pKills.length}K, ${pDmgDealt} dmg dealt (${pHeadshots} headshots), ${pDmgTaken} dmg taken, ${pUtils.length} abilities cast (${pImpacts} confirmed impacts). ${
      pDied
        ? `Eliminated at T+${Math.round(pDied.t)}s by ${pDied.killerName} (${pDied.killerWeapon}).`
        : "Survived the round."
    } Round outcome: ${wonSide ? "WIN" : "LOSS"}.`;
  }

  return {
    headline: `${replay.map.toUpperCase()} Round ${replay.roundNumber} · ${(replay.winnerSide || "complete").toUpperCase()} Victory (${replay.durationSec}s)`,
    playerVerdict,
    highlights,
    timeline,
  };
}
