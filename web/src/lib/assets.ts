export const ALL_MAPS = [
  "ascent",
  "lotus",
  "haven",
  "split",
  "abyss",
  "bind",
  "sunset",
  "icebox",
  "pearl",
  "fracture",
  "breeze",
  "corrode",
  "summit",
] as const;

export const ALL_AGENTS = [
  "astra",
  "breach",
  "brimstone",
  "chamber",
  "clove",
  "cypher",
  "deadlock",
  "fade",
  "gekko",
  "harbor",
  "iso",
  "jett",
  "kay/o",
  "killjoy",
  "miks",
  "neon",
  "omen",
  "phoenix",
  "raze",
  "reyna",
  "sage",
  "skye",
  "sova",
  "tejo",
  "veto",
  "viper",
  "vyse",
  "waylay",
  "yoru",
] as const;

export const AGENT_COLORS: Record<string, string> = {
  cypher: "#38BDF8",
  killjoy: "#FACC15",
  vyse: "#C084FC",
  chamber: "#F59E0B",
  deadlock: "#94A3B8",
  sage: "#2DD4BF",
  veto: "#F43F5E",
  sova: "#38BDF8",
  fade: "#818CF8",
  skye: "#34D399",
  breach: "#FB923C",
  "kay/o": "#60A5FA",
  gekko: "#A3E635",
  tejo: "#FBBF24",
  omen: "#8B5CF6",
  viper: "#22C55E",
  astra: "#A855F7",
  brimstone: "#F97316",
  clove: "#EC4899",
  harbor: "#06B6D4",
  jett: "#67E8F9",
  raze: "#FB7185",
  neon: "#38BDF8",
  yoru: "#6366F1",
  phoenix: "#FB923C",
  reyna: "#D946EF",
  iso: "#818CF8",
  waylay: "#F472B6",
  miks: "#22D3EE",
};

export interface AgentAbilityPreset {
  id: string;
  name: string;
  icon: string;
  radiusNorm: number;
}

export const FREE_MODE_AGENT_ABILITIES: Record<string, AgentAbilityPreset[]> = {
  cypher: [
    { id: "trapwire", name: "Trapwire", icon: "/assets/abilities/cypher_trapwire.png", radiusNorm: 0.028 },
    { id: "cyber-cage", name: "Cyber Cage", icon: "/assets/abilities/cypher_cyber-cage.png", radiusNorm: 0.036 },
    { id: "spycam", name: "Spycam", icon: "/assets/abilities/cypher_spycam.png", radiusNorm: 0.045 },
  ],
  killjoy: [
    { id: "alarmbot", name: "Alarmbot", icon: "/assets/abilities/killjoy_alarmbot.png", radiusNorm: 0.038 },
    { id: "turret", name: "Turret", icon: "/assets/abilities/killjoy_turret.png", radiusNorm: 0.055 },
    { id: "nanoswarm", name: "Nanoswarm", icon: "/assets/abilities/killjoy_nanoswarm.png", radiusNorm: 0.034 },
  ],
  vyse: [
    { id: "shear", name: "Shear", icon: "/assets/abilities/vyse_shear.png", radiusNorm: 0.04 },
    { id: "arc-rose", name: "Arc Rose", icon: "/assets/abilities/vyse_arc-rose.png", radiusNorm: 0.045 },
    { id: "razorvine", name: "Razorvine", icon: "/assets/abilities/vyse_razorvine.png", radiusNorm: 0.038 },
  ],
  chamber: [
    { id: "trademark", name: "Trademark", icon: "/assets/abilities/chamber_trademark.png", radiusNorm: 0.042 },
    { id: "rendezvous", name: "Rendezvous", icon: "/assets/abilities/chamber_rendezvous.png", radiusNorm: 0.025 },
  ],
  deadlock: [
    { id: "sonic-sensor", name: "Sonic Sensor", icon: "/assets/abilities/deadlock_sonic-sensor.png", radiusNorm: 0.044 },
    { id: "barrier-mesh", name: "Barrier Mesh", icon: "/assets/abilities/deadlock_barrier-mesh.png", radiusNorm: 0.042 },
  ],
  sage: [
    { id: "barrier-orb", name: "Barrier Orb", icon: "/assets/abilities/sage_barrier-orb.png", radiusNorm: 0.045 },
    { id: "slow-orb", name: "Slow Orb", icon: "/assets/abilities/sage_slow-orb.png", radiusNorm: 0.045 },
  ],
  omen: [
    { id: "dark-cover", name: "Dark Cover", icon: "/assets/abilities/omen_dark-cover.png", radiusNorm: 0.038 },
    { id: "paranoia", name: "Paranoia", icon: "/assets/abilities/omen_paranoia.png", radiusNorm: 0.04 },
  ],
  viper: [
    { id: "toxic-screen", name: "Toxic Screen", icon: "/assets/abilities/viper_toxic-screen.png", radiusNorm: 0.04 },
    { id: "poison-cloud", name: "Poison Cloud", icon: "/assets/abilities/viper_poison-cloud.png", radiusNorm: 0.038 },
  ],
  astra: [
    { id: "nebula", name: "Nebula", icon: "/assets/abilities/astra_nebula-dissipate.png", radiusNorm: 0.038 },
    { id: "gravity-well", name: "Gravity Well", icon: "/assets/abilities/astra_gravity-well.png", radiusNorm: 0.038 },
  ],
  brimstone: [
    { id: "sky-smoke", name: "Sky Smoke", icon: "/assets/abilities/brimstone_sky-smoke.png", radiusNorm: 0.038 },
    { id: "incendiary", name: "Incendiary", icon: "/assets/abilities/brimstone_incendiary.png", radiusNorm: 0.035 },
  ],
  clove: [
    { id: "ruse", name: "Ruse", icon: "/assets/abilities/clove_ruse.png", radiusNorm: 0.038 },
  ],
  sova: [
    { id: "recon-bolt", name: "Recon Bolt", icon: "/assets/abilities/sova_recon-bolt.png", radiusNorm: 0.085 },
    { id: "shock-bolt", name: "Shock Bolt", icon: "/assets/abilities/sova_shock-bolt.png", radiusNorm: 0.03 },
  ],
  fade: [
    { id: "haunt", name: "Haunt", icon: "/assets/abilities/fade_haunt.png", radiusNorm: 0.08 },
    { id: "prowler", name: "Prowler", icon: "/assets/abilities/fade_prowler.png", radiusNorm: 0.035 },
  ],
  breach: [
    { id: "fault-line", name: "Fault Line", icon: "/assets/abilities/breach_fault-line.png", radiusNorm: 0.045 },
    { id: "flashpoint", name: "Flashpoint", icon: "/assets/abilities/breach_flashpoint.png", radiusNorm: 0.04 },
  ],
  "kay/o": [
    { id: "zero-point", name: "ZERO/point", icon: "/assets/abilities/kay-o_zero-point.png", radiusNorm: 0.08 },
    { id: "flash-drive", name: "FLASH/drive", icon: "/assets/abilities/kay-o_flash-drive.png", radiusNorm: 0.045 },
  ],
  skye: [
    { id: "guiding-light", name: "Guiding Light", icon: "/assets/abilities/skye_guiding-light.png", radiusNorm: 0.045 },
    { id: "trailblazer", name: "Trailblazer", icon: "/assets/abilities/skye_trailblazer.png", radiusNorm: 0.04 },
  ],
};

export function getMapImageUrl(mapName: string): string {
  const clean = (mapName || "ascent").trim().toLowerCase();
  return `/assets/maps/${clean}.png`;
}

export function getAgentIconUrl(agentName: string): string {
  const clean = (agentName || "jett").trim().toLowerCase().replace("/", "");
  return `/assets/agents/${clean}.png`;
}

export function getWeaponIconUrl(
  weaponName: string,
  weaponMap?: Record<string, string>
): string | null {
  const clean = (weaponName || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (!clean) return null;
  if (weaponMap && weaponMap[clean]) return weaponMap[clean];
  return `/assets/weapons/${clean}.png`;
}

export function getAgentAllAbilities(
  agentName: string,
  byAgent?: Record<string, { id: string; name: string; slot: string; icon: string }[]>
): AgentAbilityPreset[] {
  const ag = (agentName || "").trim().toLowerCase();
  const presets = FREE_MODE_AGENT_ABILITIES[ag] ?? [];
  const radiusById = new Map(presets.map((p) => [p.id, p.radiusNorm]));

  const manifestList = byAgent?.[ag];
  if (manifestList && manifestList.length > 0) {
    return manifestList.map((m) => ({
      id: m.id,
      name: m.name,
      icon: m.icon,
      radiusNorm:
        radiusById.get(m.id) ??
        (m.slot === "Ultimate" ? 0.065 : m.slot === "Grenade" ? 0.036 : 0.042),
    }));
  }
  return presets;
}

export function getRoleIconUrl(role: string): string {
  return `/assets/roles/${role.toLowerCase()}.png`;
}

export function getAbilityIconUrl(
  abilityId: string,
  agent?: string,
  manifest?: Record<string, { icon: string }>
): string | null {
  const abSlug = (abilityId || "").trim().toLowerCase().replace("/", "-").replace("'", "-");
  const ag = (agent || "").trim().toLowerCase();
  if (manifest) {
    if (ag && manifest[`${ag}:${abSlug}`]) return manifest[`${ag}:${abSlug}`].icon;
    if (manifest[abSlug]) return manifest[abSlug].icon;
    if (manifest[abilityId.toLowerCase()]) return manifest[abilityId.toLowerCase()].icon;
  }
  const agSlug = ag.replace("/", "-");
  if (agSlug && abSlug) return `/assets/abilities/${agSlug}_${abSlug}.png`;
  return null;
}

export function formatAgentName(agent: string): string {
  if (!agent) return "Unknown";
  if (agent.toLowerCase() === "kay/o") return "KAY/O";
  return agent.charAt(0).toUpperCase() + agent.slice(1).toLowerCase();
}

export interface MapCallout {
  label: string;
  nx: number;
  ny: number;
  isSite?: boolean;
  siteLetter?: string;
}

export function selectVisibleCallouts(raw: MapCallout[]): MapCallout[] {
  const sites: MapCallout[] = [];
  const rest: MapCallout[] = [];
  for (const c of raw) {
    const m = /^([ABC])\s+Site$/i.exec(c.label.trim());
    if (m) {
      sites.push({ ...c, isSite: true, siteLetter: m[1].toUpperCase() });
    } else {
      rest.push(c);
    }
  }
  const out: MapCallout[] = [...sites];
  for (const c of rest) {
    if (!out.some((o) => Math.hypot(o.nx - c.nx, o.ny - c.ny) < 0.13)) {
      out.push(c);
    }
  }
  return out;
}

export function buildYouTubeVodUrl(
  teams: string,
  eventName: string,
  mapName: string,
  dateStr?: string
): string {
  const yr = (dateStr || "").slice(0, 4);
  const q = [teams, eventName, mapName, yr, "VALORANT VOD"].filter(Boolean).join(" ");
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

export interface MapTransformInfo {
  displayName: string;
  callouts: MapCallout[];
}

export const CATEGORY_STYLE: Record<
  string,
  { label: string; roleIcon: string; color: string; bg: string }
> = {
  placeable_sentinel: {
    label: "Sentinel",
    roleIcon: "/assets/roles/sentinel.png",
    color: "#FF4655",
    bg: "rgba(255, 70, 85, 0.16)",
  },
  recon: {
    label: "Recon",
    roleIcon: "/assets/roles/initiator.png",
    color: "#00AEEF",
    bg: "rgba(0, 174, 239, 0.16)",
  },
  smoke: {
    label: "Smoke",
    roleIcon: "/assets/roles/controller.png",
    color: "#A855F7",
    bg: "rgba(168, 85, 247, 0.16)",
  },
  stall: {
    label: "Stall / Stun",
    roleIcon: "/assets/roles/initiator.png",
    color: "#F59E0B",
    bg: "rgba(245, 158, 11, 0.16)",
  },
  flash: {
    label: "Flash",
    roleIcon: "/assets/roles/duelist.png",
    color: "#14B8A6",
    bg: "rgba(20, 184, 166, 0.16)",
  },
};
