import { z } from "zod";

/**
 * PRISMIX Studio Compatibility Schemas (derived directly from AudioCore3/src/cloud/scene_serializer.cpp,
 * AudioCore3/src/model/mixer_state.h, and AudioCore3/src/dsp/geq_model.h).
 */

export const PRISMIX_SCENE_SCHEMA_VERSION = 1;
export const PRISMIX_PRESET_SCHEMA_VERSION = 1;

export const eqBandSchema = z.object({
  freq: z.number().min(20).max(20000),
  gain: z.number().min(-24).max(24),
  q: z.number().min(0.1).max(20),
  enabled: z.boolean(),
  filter_type: z.number().int().min(0).max(4), // 0:Low Shelf, 1:Bell, 2:High Shelf, 3:HPF, 4:LPF
});

export const compressorSchema = z.object({
  bypass: z.boolean(),
  threshold: z.number().min(-60).max(0),
  ratio: z.number().min(1).max(100),
  attack: z.number().min(0.1).max(500),
  release: z.number().min(1).max(3000),
  knee: z.number().min(0).max(24),
  makeup: z.number().min(-24).max(24),
});

export const limiterSchema = z.object({
  enabled: z.boolean(),
  ceiling_db: z.number().min(-24).max(0),
  release_ms: z.number().min(1).max(2000),
});

export const gateSchema = z.object({
  on: z.boolean(),
  threshold: z.number().min(-80).max(0),
  range: z.number().min(-80).max(0),
  attack: z.number().min(0.1).max(500),
  hold: z.number().min(0).max(2000),
  release: z.number().min(1).max(3000),
  key_source: z.number().int().min(0).max(9).optional().default(0),
});

export const fxSlotSchema = z.object({
  uri: z.string().min(1).max(300),
  bypassed: z.boolean().default(false),
  enabled: z.boolean().default(true),
  parameters: z.record(z.string(), z.number().finite()).default({}),
});

export const channelStripSchema = z.object({
  id: z.number().int().min(0).max(200),
  type: z.number().int().min(0).max(3).optional(),
  format: z.number().int().min(0).max(1).optional(),
  name: z.string().min(1).max(31),
  input_label: z.string().max(31).optional().default("UNASSIGNED"),
  input_source_index: z.number().int().optional().default(-1),
  input_source_index_r: z.number().int().optional().default(-1),
  fader: z.number().min(0).max(1),
  return_gain: z.number().min(0).max(1).optional().default(0.86),
  gain: z.number().min(0).max(1).optional().default(0.5),
  pan: z.number().min(0).max(1),
  mute: z.boolean(),
  solo: z.boolean(),
  route_to_main: z.boolean().optional().default(true),
  meter_post_fader: z.boolean().optional().default(true),
  output_route: z.number().int().min(0).max(3).optional().default(1),
  output_route_index: z.number().int().min(0).optional().default(0),
  polarity_inverted: z.boolean().optional().default(false),
  phantom_on: z.boolean().optional().default(false),
  hpf_on: z.boolean().optional().default(true),
  hpf_frequency: z.number().min(20).max(20000).optional().default(80),
  dca_assign_mask: z.number().int().min(0).max(255).optional().default(0),
  group_bus_assign: z.number().int().min(-1).max(3).optional().default(-1),
  bus_assign: z.array(z.boolean()).optional(),
  eq_bypass: z.boolean().optional().default(false),
  eq_bands: z.array(eqBandSchema).max(4).optional(),
  geq_mode_active: z.boolean().optional().default(false),
  geq_bypass: z.boolean().optional().default(false),
  geq_gains: z.array(z.number().min(-15).max(15)).max(31).optional(),
  compressor: compressorSchema.optional(),
  limiter: limiterSchema.optional(),
  gate: gateSchema.optional(),
  fx_rack: z.array(fxSlotSchema).max(8).optional(),
});

export const prismixSceneConfigSchema = z
  .object({
    app: z.string().default("PRISMIX"),
    schema_version: z.number().int().min(1).default(PRISMIX_SCENE_SCHEMA_VERSION),
    channels: z.array(channelStripSchema).max(32),
    master: channelStripSchema.optional(),
    aux_buses: z.array(channelStripSchema).max(16).optional(),
    dca_groups: z
      .array(
        z.object({
          id: z.number().int().min(1).max(8),
          name: z.string().max(31),
          fader: z.number().min(0).max(1),
          mute: z.boolean(),
          solo: z.boolean(),
          channel_mask: z.number().int().min(0),
        }),
      )
      .max(8)
      .optional(),
    routing_matrix: z.record(z.string(), z.unknown()).optional(),
  })
  .passthrough();

export type PrismixSceneConfig = z.infer<typeof prismixSceneConfigSchema>;

/**
 * Versioned generic scene container for scenes whose inner DSP format is external/unverified
 * or originates from newer/older PRISMIX builds.
 */
export const sceneCreateSchema = z.object({
  name: z.string().trim().min(1, "Scene name is required").max(200),
  description: z.string().max(1000).optional().default(""),
  schema_version: z.number().int().min(1).default(PRISMIX_SCENE_SCHEMA_VERSION),
  sample_rate: z.union([
    z.literal(44100),
    z.literal(48000),
    z.literal(88200),
    z.literal(96000),
  ]).default(48000),
  channel_count: z.number().int().min(0).max(32).default(4),
  aux_count: z.number().int().min(0).max(16).default(4),
  device_compatibility: z
    .array(z.string().min(1).max(64))
    .min(1)
    .default(["PRISMIX Studio", "PRISMIX-HCU"]),
  folder_id: z.string().uuid().nullable().optional().default(null),
  config_json: z.record(z.string(), z.unknown()).nullable().optional().default(null),
  change_note: z.string().max(300).optional().default("Initial version"),
});

export const presetTypeSchema = z.enum([
  "channel",
  "eq",
  "geq",
  "compressor",
  "gate",
  "limiter",
  "dynamics",
  "pedalboard",
]);

export const eqPresetParamsSchema = z.object({
  eq_bypass: z.boolean().default(false),
  bands: z.array(eqBandSchema).length(4),
});

export const geqPresetParamsSchema = z.object({
  geq_bypass: z.boolean().default(false),
  gains: z.array(z.number().min(-12).max(12)).length(31),
});

export const dynamicsPresetParamsSchema = z.object({
  compressor: compressorSchema,
  gate: gateSchema,
  limiter: limiterSchema,
});

export const presetCreateSchema = z.object({
  name: z.string().trim().min(1, "Preset name is required").max(200),
  preset_type: presetTypeSchema,
  author: z.string().max(120).optional().default(""),
  description: z.string().max(1000).optional().default(""),
  schema_version: z.number().int().min(1).default(PRISMIX_PRESET_SCHEMA_VERSION),
  parameters_json: z.record(z.string(), z.unknown()),
  device_compatibility: z
    .array(z.string().min(1).max(64))
    .min(1)
    .default(["PRISMIX Studio"]),
  folder_id: z.string().uuid().nullable().optional().default(null),
});

export const deviceTypeSchema = z.enum([
  "prismix_studio",
  "prismix_console",
  "prismix_hcu_bridge",
]);

export const pairingInitSchema = z.object({
  device_name: z.string().trim().min(1).max(120),
  device_type: deviceTypeSchema.default("prismix_studio"),
  hardware_id: z.string().max(120).optional(),
  firmware_version: z.string().max(64).optional().default(""),
  software_version: z.string().max(64).optional().default(""),
});

export const pairingApproveSchema = z.object({
  pairing_code: z.string().trim().min(6).max(16),
  action: z.enum(["approve", "deny"]).default("approve"),
});

export const pairingExchangeSchema = z.object({
  session_id: z.string().uuid(),
  exchange_secret: z.string().min(16).max(256),
});

export function buildDefaultChannelStrip(id: number, name: string): z.infer<typeof channelStripSchema> {
  return {
    id,
    type: 0,
    format: 0,
    name,
    input_label: `IN ${String(id).padStart(2, "0")}`,
    input_source_index: id - 1,
    input_source_index_r: -1,
    fader: 0.86,
    return_gain: 0.86,
    gain: 0.5,
    pan: 0.5,
    mute: false,
    solo: false,
    route_to_main: true,
    meter_post_fader: true,
    output_route: 1,
    output_route_index: 0,
    polarity_inverted: false,
    phantom_on: false,
    hpf_on: true,
    hpf_frequency: 80,
    dca_assign_mask: 0,
    group_bus_assign: -1,
    eq_bypass: false,
    eq_bands: [
      { freq: 80, gain: 0, q: 0.7, enabled: true, filter_type: 0 },
      { freq: 350, gain: 0, q: 1.0, enabled: true, filter_type: 1 },
      { freq: 2500, gain: 0, q: 1.0, enabled: true, filter_type: 1 },
      { freq: 10000, gain: 0, q: 0.7, enabled: true, filter_type: 2 },
    ],
    geq_mode_active: false,
    geq_bypass: false,
    geq_gains: Array(31).fill(0),
    compressor: {
      bypass: false,
      threshold: -18,
      ratio: 4,
      attack: 10,
      release: 80,
      knee: 6,
      makeup: 0,
    },
    limiter: {
      enabled: false,
      ceiling_db: -0.1,
      release_ms: 50,
    },
    gate: {
      on: true,
      threshold: -48,
      range: -60,
      attack: 5,
      hold: 50,
      release: 120,
      key_source: 0,
    },
    fx_rack: [],
  };
}

export function buildDefaultSceneConfig(channelCount = 4): PrismixSceneConfig {
  const count = Math.max(0, Math.min(32, channelCount));
  return {
    app: "PRISMIX",
    schema_version: PRISMIX_SCENE_SCHEMA_VERSION,
    channels: Array.from({ length: count }, (_, idx) =>
      buildDefaultChannelStrip(idx + 1, `CH ${String(idx + 1).padStart(2, "0")}`),
    ),
    master: {
      ...buildDefaultChannelStrip(0, "MAIN L/R"),
      type: 3,
      format: 1,
      input_label: "OUT L/R",
      input_source_index: -1,
    },
  };
}
