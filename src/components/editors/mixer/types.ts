export interface EqBand {
  freq: number;
  gain: number;
  q: number;
  enabled: boolean;
  filter_type: number; // 0: Low Shelf, 1: Bell, 2: High Shelf, 3: HPF, 4: LPF
}

export interface CompressorState {
  bypass: boolean;
  threshold: number;
  ratio: number;
  attack: number;
  release: number;
  knee: number;
  makeup: number;
}

export interface LimiterState {
  enabled: boolean;
  ceiling_db: number;
  release_ms: number;
}

export interface GateState {
  on: boolean;
  threshold: number;
  range: number;
  attack: number;
  hold: number;
  release: number;
  key_source: number;
}

export interface SidechainState {
  enabled: boolean;
  low: number;
  high: number;
}

export interface SpeakerDelayState {
  enabled: boolean;
  link: boolean;
  left_ms: number;
  right_ms: number;
}

export interface AuxSendState {
  level: number;
  enabled: boolean;
  pre_fader: boolean;
}

export interface FxSlotState {
  uri: string;
  bypassed: boolean;
  enabled: boolean;
  parameters: Record<string, number>;
}

export interface PrismixStrip {
  id: number;
  type?: number;
  format?: number;
  name: string;
  input_label?: string;
  input_source_index?: number;
  input_source_index_r?: number;
  fader: number;
  return_gain?: number;
  gain?: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  route_to_main?: boolean;
  meter_post_fader?: boolean;
  output_route?: number;
  output_route_index?: number;
  polarity_inverted?: boolean;
  phantom_on?: boolean;
  hpf_on?: boolean;
  hpf_frequency?: number;
  dca_assign_mask?: number;
  group_bus_assign?: number;
  bus_assign?: boolean[];
  eq_bypass?: boolean;
  eq_bands?: EqBand[];
  geq_mode_active?: boolean;
  geq_bypass?: boolean;
  geq_gains?: number[];
  compressor?: CompressorState;
  limiter?: LimiterState;
  gate?: GateState;
  sidechain?: SidechainState;
  speaker_delay?: SpeakerDelayState;
  sends?: AuxSendState[];
  fx_rack?: FxSlotState[];
  [key: string]: unknown;
}

export interface DcaGroupState {
  id: number;
  name: string;
  fader: number;
  mute: boolean;
  solo: boolean;
  channel_mask: number;
}

export interface RoutingMatrixState {
  channel_bus_matrix?: boolean[][];
  bus_main_lr?: boolean[];
  output_patch?: number[];
  [key: string]: unknown;
}

export interface PrismixSceneConfigData {
  app?: string;
  schema_version?: number;
  channels: PrismixStrip[];
  master?: PrismixStrip;
  aux_buses?: PrismixStrip[];
  dca_groups?: DcaGroupState[];
  routing_matrix?: RoutingMatrixState;
  [key: string]: unknown;
}

export const GEQ_BAND_FREQS = [
  "20", "25", "31.5", "40", "50", "63", "80", "100", "125", "160",
  "200", "250", "315", "400", "500", "630", "800", "1k", "1.25k", "1.6k",
  "2k", "2.5k", "3.15k", "4k", "5k", "6.3k", "8k", "10k", "12.5k", "16k", "20k",
];

export const FILTER_TYPE_LABELS: Record<number, string> = {
  0: "Low Shelf",
  1: "Bell",
  2: "High Shelf",
  3: "HPF",
  4: "LPF",
};

export function faderToDb(linear: number): string {
  if (linear <= 0.001) return "-∞ dB";
  // PRISMIX unity fader is ~0.86 -> 0.0 dB, 1.0 -> +10 dB
  const db = linear >= 0.86
    ? ((linear - 0.86) / 0.14) * 10
    : 20 * Math.log10(linear / 0.86);
  const clamped = Math.max(-72, Math.min(10, db));
  return `${clamped >= 0 ? "+" : ""}${clamped.toFixed(1)} dB`;
}

export function formatPan(pan: number): string {
  const centered = Math.round((pan - 0.5) * 200);
  if (Math.abs(centered) <= 2) return "C";
  return centered < 0 ? `L${Math.abs(centered)}` : `R${centered}`;
}

export function defaultEqBands(): EqBand[] {
  return [
    { freq: 100, gain: 0, q: 0.7, enabled: true, filter_type: 0 },
    { freq: 400, gain: 0, q: 1.0, enabled: true, filter_type: 1 },
    { freq: 2000, gain: 0, q: 1.0, enabled: true, filter_type: 1 },
    { freq: 8000, gain: 0, q: 0.7, enabled: true, filter_type: 2 },
  ];
}

export function normalizeStrip(strip: PrismixStrip): PrismixStrip {
  return {
    ...strip,
    format: strip.format ?? 0,
    input_label: strip.input_label ?? "UNASSIGNED",
    input_source_index: strip.input_source_index ?? -1,
    input_source_index_r: strip.input_source_index_r ?? -1,
    return_gain: strip.return_gain ?? 0.86,
    gain: strip.gain ?? 0.5,
    route_to_main: strip.route_to_main ?? true,
    meter_post_fader: strip.meter_post_fader ?? true,
    output_route: strip.output_route ?? 1,
    output_route_index: strip.output_route_index ?? 0,
    polarity_inverted: strip.polarity_inverted ?? false,
    phantom_on: strip.phantom_on ?? false,
    hpf_on: strip.hpf_on ?? true,
    hpf_frequency: strip.hpf_frequency ?? 80,
    dca_assign_mask: strip.dca_assign_mask ?? 0,
    group_bus_assign: strip.group_bus_assign ?? -1,
    bus_assign: strip.bus_assign ?? [false, false, false, false],
    eq_bypass: strip.eq_bypass ?? false,
    eq_bands: strip.eq_bands && strip.eq_bands.length === 4 ? strip.eq_bands : defaultEqBands(),
    geq_mode_active: strip.geq_mode_active ?? false,
    geq_bypass: strip.geq_bypass ?? false,
    geq_gains:
      strip.geq_gains && strip.geq_gains.length === 31
        ? strip.geq_gains
        : Array.from({ length: 31 }, () => 0),
    compressor: strip.compressor ?? {
      bypass: false,
      threshold: -18,
      ratio: 4,
      attack: 10,
      release: 80,
      knee: 6,
      makeup: 0,
    },
    limiter: strip.limiter ?? {
      enabled: false,
      ceiling_db: -0.1,
      release_ms: 50,
    },
    gate: strip.gate ?? {
      on: false,
      threshold: -48,
      range: -60,
      attack: 5,
      hold: 50,
      release: 120,
      key_source: 0,
    },
    sidechain: strip.sidechain ?? {
      enabled: false,
      low: 80,
      high: 8000,
    },
    speaker_delay: strip.speaker_delay ?? {
      enabled: false,
      link: true,
      left_ms: 0,
      right_ms: 0,
    },
    sends:
      strip.sends && strip.sends.length === 4
        ? strip.sends
        : Array.from({ length: 4 }, () => ({ level: 0, enabled: true, pre_fader: false })),
    fx_rack: strip.fx_rack ?? [],
  };
}
