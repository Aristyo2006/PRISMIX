import type { NamArchitecture } from "@/types/database";

export interface ParsedNamMetadata {
  version: string;
  architecture: NamArchitecture;
  sample_rate: number;
  estimated_mflops: number;
  meets_realtime_budget: boolean;
  validation_error: string;
  weight_count: number;
}

/**
 * Inspects a `.nam` JSON buffer using the exact real-time budget rules defined in
 * AudioCore3/src/dsp/nam/nam_model.cpp (ARM64 S905X target).
 */
export function parseNamJson(jsonText: string): ParsedNamMetadata {
  let raw: Record<string, unknown>;
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        version: "0.5.0",
        architecture: "Unknown",
        sample_rate: 48000,
        estimated_mflops: 0,
        meets_realtime_budget: false,
        validation_error: "NAM file root must be a JSON object.",
        weight_count: 0,
      };
    }
    raw = parsed as Record<string, unknown>;
  } catch {
    return {
      version: "0.5.0",
      architecture: "Unknown",
      sample_rate: 48000,
      estimated_mflops: 0,
      meets_realtime_budget: false,
      validation_error: "Invalid JSON in .nam file.",
      weight_count: 0,
    };
  }

  const version = typeof raw.version === "string" ? raw.version : "0.5.0";
  const archRaw = typeof raw.architecture === "string" ? raw.architecture : "";
  const architecture: NamArchitecture =
    archRaw === "Linear" || archRaw === "LSTM" || archRaw === "WaveNet"
      ? archRaw
      : "Unknown";

  const sample_rate =
    typeof raw.sample_rate === "number" && Number.isFinite(raw.sample_rate) && raw.sample_rate > 0
      ? Math.round(raw.sample_rate)
      : 48000;

  const weights = Array.isArray(raw.weights) ? raw.weights : [];
  const config =
    raw.config && typeof raw.config === "object" && !Array.isArray(raw.config)
      ? (raw.config as Record<string, unknown>)
      : {};

  if (architecture === "Unknown") {
    return {
      version,
      architecture,
      sample_rate,
      estimated_mflops: 0,
      meets_realtime_budget: false,
      validation_error: `Unsupported or missing architecture: "${archRaw}"`,
      weight_count: weights.length,
    };
  }

  if (architecture === "Linear") {
    if (weights.length === 0) {
      return {
        version,
        architecture,
        sample_rate,
        estimated_mflops: 0,
        meets_realtime_budget: false,
        validation_error: "Linear model contains no weights.",
        weight_count: 0,
      };
    }
    const receptiveField =
      typeof config.receptive_field === "number" && config.receptive_field > 0
        ? config.receptive_field
        : weights.length;
    const effectiveField = Math.min(weights.length, Math.round(receptiveField)) || weights.length;
    const mflops = Math.round((2 * effectiveField * sample_rate) / 1_000_000);
    const meets = effectiveField <= 4096;
    return {
      version,
      architecture,
      sample_rate,
      estimated_mflops: mflops,
      meets_realtime_budget: meets,
      validation_error: meets
        ? ""
        : `Receptive field (${effectiveField}) exceeds S905X real-time budget (max 4096).`,
      weight_count: weights.length,
    };
  }

  if (architecture === "LSTM") {
    const hiddenSize =
      typeof config.hidden_size === "number" && config.hidden_size > 0
        ? Math.round(config.hidden_size)
        : 16;
    const numLayers =
      typeof config.num_layers === "number" && config.num_layers > 0
        ? Math.round(config.num_layers)
        : 1;

    if (hiddenSize > 32 || numLayers > 1) {
      return {
        version,
        architecture,
        sample_rate,
        estimated_mflops: 0,
        meets_realtime_budget: false,
        validation_error: `LSTM hidden_size=${hiddenSize} layers=${numLayers} exceeds low-CPU real-time budget (max hidden_size=32, layers=1).`,
        weight_count: weights.length,
      };
    }

    const expectedWeights =
      4 * hiddenSize + 4 * hiddenSize * hiddenSize + 4 * hiddenSize + 4 * hiddenSize + hiddenSize + 1;
    if (weights.length < expectedWeights) {
      return {
        version,
        architecture,
        sample_rate,
        estimated_mflops: 0,
        meets_realtime_budget: false,
        validation_error: `LSTM weights count (${weights.length}) is less than expected (${expectedWeights}).`,
        weight_count: weights.length,
      };
    }

    const macs = 4 * hiddenSize + 4 * hiddenSize * hiddenSize + hiddenSize;
    const mflops = Math.round((2 * macs * sample_rate) / 1_000_000);
    return {
      version,
      architecture,
      sample_rate,
      estimated_mflops: mflops,
      meets_realtime_budget: true,
      validation_error: "",
      weight_count: weights.length,
    };
  }

  // WaveNet
  const numChannels =
    typeof config.num_channels === "number" && config.num_channels > 0
      ? Math.round(config.num_channels)
      : 4;
  const meets = numChannels <= 8;
  return {
    version,
    architecture,
    sample_rate,
    estimated_mflops: meets ? 45 : 120,
    meets_realtime_budget: meets,
    validation_error: meets
      ? ""
      : `WaveNet num_channels=${numChannels} exceeds low-power real-time budget (max 8).`,
    weight_count: weights.length,
  };
}
