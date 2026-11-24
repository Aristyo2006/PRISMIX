import { describe, expect, it } from "vitest";
import { parseNamJson } from "@/lib/prismix/nam-parser";
import {
  buildDefaultSceneConfig,
  dynamicsPresetParamsSchema,
  eqPresetParamsSchema,
  geqPresetParamsSchema,
  prismixSceneConfigSchema,
} from "@/lib/prismix/schemas";
import { computeSyncState } from "@/lib/prismix/sync";

describe("PRISMIX Domain Schemas & Parsers", () => {
  it("validates default PRISMIX scene config v1", () => {
    const scene = buildDefaultSceneConfig(4);
    const result = prismixSceneConfigSchema.safeParse(scene);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.channels).toHaveLength(4);
      expect(result.data.channels[0].fader).toBe(0.86);
    }
  });

  it("rejects out-of-range fader and EQ gain values", () => {
    const scene = buildDefaultSceneConfig(1);
    scene.channels[0].fader = 1.5;
    expect(prismixSceneConfigSchema.safeParse(scene).success).toBe(false);

    const eq = eqPresetParamsSchema.safeParse({
      eq_bypass: false,
      bands: [
        { freq: 80, gain: 40, q: 1, enabled: true, filter_type: 0 },
        { freq: 350, gain: 0, q: 1, enabled: true, filter_type: 1 },
        { freq: 2500, gain: 0, q: 1, enabled: true, filter_type: 1 },
        { freq: 10000, gain: 0, q: 1, enabled: true, filter_type: 2 },
      ],
    });
    expect(eq.success).toBe(false);
  });

  it("validates 31-band GEQ and Dynamics preset schemas", () => {
    const geq = geqPresetParamsSchema.safeParse({
      geq_bypass: false,
      gains: Array(31).fill(-3.5),
    });
    expect(geq.success).toBe(true);

    const dyn = dynamicsPresetParamsSchema.safeParse({
      compressor: { bypass: false, threshold: -18, ratio: 4, attack: 10, release: 80, knee: 6, makeup: 2 },
      gate: { on: true, threshold: -48, range: -60, attack: 5, hold: 50, release: 120, key_source: 0 },
      limiter: { enabled: true, ceiling_db: -0.3, release_ms: 50 },
    });
    expect(dyn.success).toBe(true);
  });

  it("parses Linear NAM models and enforces S905X real-time receptive field budget", () => {
    const okNam = JSON.stringify({
      version: "0.5.3",
      architecture: "Linear",
      sample_rate: 48000,
      config: { receptive_field: 64, bias: false },
      weights: Array(64).fill(0.01),
    });
    const parsedOk = parseNamJson(okNam);
    expect(parsedOk.architecture).toBe("Linear");
    expect(parsedOk.meets_realtime_budget).toBe(true);
    expect(parsedOk.validation_error).toBe("");

    const tooLargeNam = JSON.stringify({
      version: "0.5.3",
      architecture: "Linear",
      sample_rate: 48000,
      config: { receptive_field: 5000, bias: false },
      weights: Array(5000).fill(0.001),
    });
    const parsedLarge = parseNamJson(tooLargeNam);
    expect(parsedLarge.meets_realtime_budget).toBe(false);
    expect(parsedLarge.validation_error).toContain("exceeds S905X real-time budget");
  });

  it("flags oversized LSTM NAM models as exceeding low-CPU real-time budget", () => {
    const heavyLstm = JSON.stringify({
      version: "0.5.0",
      architecture: "LSTM",
      sample_rate: 48000,
      config: { hidden_size: 64, num_layers: 1 },
      weights: [0.1],
    });
    const parsed = parseNamJson(heavyLstm);
    expect(parsed.architecture).toBe("LSTM");
    expect(parsed.meets_realtime_budget).toBe(false);
  });

  it("computes offline-first sync states accurately without silent overwrites", () => {
    expect(
      computeSyncState({ localVersion: 2, cloudVersion: 2, localSha: "abc", cloudSha: "abc" }),
    ).toBe("synced");
    expect(
      computeSyncState({ localVersion: 3, cloudVersion: 2, localSha: "def", cloudSha: "abc" }),
    ).toBe("local_newer");
    expect(
      computeSyncState({ localVersion: 2, cloudVersion: 3, localSha: "abc", cloudSha: "xyz" }),
    ).toBe("cloud_newer");
    expect(
      computeSyncState({
        localVersion: 2,
        cloudVersion: 2,
        localSha: "local1",
        cloudSha: "cloud1",
        lastSyncedSha: "base0",
      }),
    ).toBe("both_modified");
  });
});
