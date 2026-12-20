"""Deterministic evidence-cited Anti-Strat & Cloud9 Self-Scouting engine."""

from __future__ import annotations

from collections import defaultdict
from typing import Any


def _confidence(total_rounds: int) -> str:
    if total_rounds >= 15:
        return "high"
    if total_rounds >= 6:
        return "medium"
    return "low"


def generate_antistrats(
    utility_events: list[dict[str, Any]],
    weapon_records: list[dict[str, Any]],
    round_denominators: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Generate strictly evidence-cited tactical recommendations & self-scout alerts."""
    # Index total rounds per (teamName, map, side)
    denom_rounds: dict[tuple[str, str, str], int] = defaultdict(int)
    denom_series: dict[tuple[str, str, str], set[str]] = defaultdict(set)
    for d in round_denominators:
        key = (d["teamName"], d["map"], d["side"])
        denom_rounds[key] += int(d["rounds"])
        denom_series[key].add(d["seriesId"])

    insights: list[dict[str, Any]] = []

    # 1. Placeable Sentinel & Utility Zone Tendencies
    # Count unique rounds where (team, map, side, agent, ability, callout) occurred
    zone_rounds: dict[tuple[str, str, str, str, str, str, str], set[tuple[str, int]]] = defaultdict(set)
    zone_coords: dict[tuple[str, str, str, str, str, str, str], list[tuple[float, float]]] = defaultdict(list)

    for ev in utility_events:
        if ev["category"] not in ("placeable_sentinel", "recon", "stall", "smoke"):
            continue
        k = (
            ev["teamName"],
            ev["map"],
            ev["side"],
            ev["category"],
            ev["agent"],
            ev["abilityName"],
            ev["callout"],
        )
        zone_rounds[k].add((ev["gameId"], int(ev["roundNumber"])))
        zone_coords[k].append((float(ev["projNx"]), float(ev["projNy"])))

    for k, rnd_set in zone_rounds.items():
        team, m_name, side, cat, agent, ab_name, callout = k
        total = denom_rounds.get((team, m_name, side), 0)
        if total < 4:
            continue
        count = len(rnd_set)
        pct = round(100.0 * count / total, 1)
        min_pct = 38.0 if cat == "placeable_sentinel" else 45.0
        if pct < min_pct or count < 3:
            continue

        pts = zone_coords[k]
        avg_nx = round(sum(p[0] for p in pts) / len(pts), 4)
        avg_ny = round(sum(p[1] for p in pts) / len(pts), 4)
        matches_n = len(denom_series.get((team, m_name, side), set()))
        is_c9 = "cloud9" in team.lower()

        if cat == "placeable_sentinel":
            counter = (
                f"Pre-clear {callout} with Sova Shock Bolt, Raze Paint Shells, or KAY/O ZERO/point "
                f"before executing; or fast-hit opposite lane while {agent.title()} anchor is committed."
            )
            title = f"{team} {agent.title()} {ab_name} Lockdown @ {callout}"
        elif cat == "recon":
            counter = (
                f"Expect early {agent.title()} {ab_name} toward {callout}; pre-aim/break scan or "
                f"hold passive off-angles for 3 seconds before re-peeking."
            )
            title = f"{team} {agent.title()} {ab_name} Info Pattern @ {callout}"
        else:
            counter = (
                f"{team} frequently layers {ab_name} on {callout} ({side}); delay entry 4s or "
                f"split pressure through Mid to force utility rotation."
            )
            title = f"{team} {ab_name} Zone Control @ {callout}"

        insights.append(
            {
                "id": f"util-{team}-{m_name}-{side}-{agent}-{ab_name}-{callout}".lower().replace(" ", "-"),
                "type": "self_scout_alert" if is_c9 else "anti_strat",
                "category": cat,
                "teamName": team,
                "map": m_name,
                "side": side,
                "agent": agent,
                "abilityName": ab_name,
                "callout": callout,
                "nx": avg_nx,
                "ny": avg_ny,
                "title": title,
                "claim": f"{team} deploys {agent.title()} {ab_name} at {callout} in {pct}% of {side} rounds on {m_name.title()}.",
                "evidence": f"{count}/{total} {side} rounds ({pct}%) across {matches_n} match(es)",
                "sampleHits": count,
                "sampleTotal": total,
                "pct": pct,
                "confidence": _confidence(total),
                "counterPlay": (
                    f"[Self-Scout Predictability] {team} repeats this setup at {pct}% rate — vary {agent.title()} placement or layer fake utility."
                    if is_c9
                    else counter
                ),
            }
        )

    # 2. Operator / Sniper & Heavy Weapon Tendencies
    op_groups: dict[tuple[str, str, str, str], list[dict[str, Any]]] = defaultdict(list)
    for rec in weapon_records:
        op_groups[(rec["teamName"], rec["map"], rec["side"], rec["weapon"])].append(rec)

    for (team, m_name, side, weapon), recs in op_groups.items():
        total = denom_rounds.get((team, m_name, side), 0)
        if total < 4 or len(recs) < 2:
            continue
        unique_rnds = len({(r["gameId"], r["roundNumber"]) for r in recs})
        pct = round(100.0 * unique_rnds / total, 1)
        agg_cnt = sum(1 for r in recs if r["earlyPosture"] == "Aggressive Forward")
        agg_pct = round(100.0 * agg_cnt / len(recs), 1)
        top_callout = max(
            {r["earlyCallout"] for r in recs},
            key=lambda c: sum(1 for r in recs if r["earlyCallout"] == c),
        )
        top_player = max(
            {r["playerName"] for r in recs},
            key=lambda p: sum(1 for r in recs if r["playerName"] == p),
        )
        # Representative coordinates
        early_pts = [
            (r["windows"]["0-20s"]["nx"], r["windows"]["0-20s"]["ny"])
            for r in recs
            if "0-20s" in r["windows"]
        ]
        avg_nx = round(sum(p[0] for p in early_pts) / len(early_pts), 4) if early_pts else 0.5
        avg_ny = round(sum(p[1] for p in early_pts) / len(early_pts), 4) if early_pts else 0.5
        matches_n = len(denom_series.get((team, m_name, side), set()))
        is_c9 = "cloud9" in team.lower()

        insights.append(
            {
                "id": f"wpn-{team}-{m_name}-{side}-{weapon}".lower().replace(" ", "-"),
                "type": "self_scout_alert" if is_c9 else "anti_strat",
                "category": "operator_tendency",
                "teamName": team,
                "map": m_name,
                "side": side,
                "agent": recs[0]["agent"],
                "abilityName": weapon.title(),
                "callout": top_callout,
                "nx": avg_nx,
                "ny": avg_ny,
                "title": f"{team} {weapon.title()} ({top_player}) — {agg_pct}% Early Forward @ {top_callout}",
                "claim": (
                    f"{team} fields {weapon.title()} (primary: {top_player}) in {pct}% of {side} rounds on {m_name.title()}, "
                    f"taking early 0–20s forward angles {agg_pct}% of the time around {top_callout}."
                ),
                "evidence": f"{unique_rnds}/{total} {side} rounds ({pct}%) across {matches_n} match(es)",
                "sampleHits": unique_rnds,
                "sampleTotal": total,
                "pct": pct,
                "confidence": _confidence(total),
                "counterPlay": (
                    f"[Self-Scout] {top_player}'s {weapon.title()} timing at {top_callout} is readable ({agg_pct}% forward); mix passive off-angles."
                    if is_c9
                    else f"Smoke/flash {top_callout} in 0–15s to deny {top_player}'s {weapon.title()} opening line, or jump-spot with drone/dog before committing."
                ),
            }
        )

    insights.sort(key=lambda x: (x["sampleHits"], x["pct"]), reverse=True)
    return insights
