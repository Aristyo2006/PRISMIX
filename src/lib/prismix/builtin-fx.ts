/**
 * Official built-in PRISMIX Studio FX parameter schemas and 31-band ISO GEQ definitions.
 * Sourced directly from AudioCore3/src/model/plugin_model.cpp and AudioCore3/src/dsp/geq_model.cpp.
 * Note: Actual audio DSP execution belongs strictly to PRISMIX Studio / AudioCore.
 */

export interface FxParameterDescriptor {
  id: string;
  name: string;
  unit: string;
  min_val: number;
  max_val: number;
  default_val: number;
  step: number;
  is_toggle: boolean;
}

export interface BuiltinFxDefinition {
  uri: string;
  name: string;
  category: string;
  author: string;
  description: string;
  source_type: "builtin" | "lv2";
  is_live_dsp: boolean;
  supports_mono: boolean;
  supports_stereo: boolean;
  parameters: FxParameterDescriptor[];
}

export const GEQ_ISO_FREQUENCIES = [
  20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160,
  200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000,
  20000,
] as const;

export const GEQ_ISO_LABELS = [
  "20", "25", "31.5", "40", "50", "63", "80", "100", "125", "160",
  "200", "250", "315", "400", "500", "630", "800", "1k", "1.25k", "1.6k",
  "2k", "2.5k", "3.15k", "4k", "5k", "6.3k", "8k", "10k", "12.5k", "16k",
  "20k",
] as const;

export const BUILTIN_PRISMIX_FX_CATALOG: BuiltinFxDefinition[] = [
  {
    uri: "http://audiocore.org/plugins/compressor",
    name: "Studio Compressor",
    category: "Dynamics",
    author: "AudioCore DSP",
    description: "VCA-style precision peak and RMS compressor with adjustable knee",
    source_type: "builtin",
    is_live_dsp: true,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "thresh", name: "Threshold", unit: "dB", min_val: -60, max_val: 0, default_val: -18, step: 0.5, is_toggle: false },
      { id: "ratio", name: "Ratio", unit: ":1", min_val: 1, max_val: 20, default_val: 4, step: 0.1, is_toggle: false },
      { id: "attack", name: "Attack", unit: "ms", min_val: 0.1, max_val: 100, default_val: 10, step: 0.5, is_toggle: false },
      { id: "release", name: "Release", unit: "ms", min_val: 10, max_val: 1000, default_val: 80, step: 5, is_toggle: false },
      { id: "knee", name: "Knee", unit: "dB", min_val: 0, max_val: 24, default_val: 6, step: 0.5, is_toggle: false },
      { id: "makeup", name: "Makeup", unit: "dB", min_val: -12, max_val: 24, default_val: 0, step: 0.5, is_toggle: false },
    ],
  },
  {
    uri: "http://audiocore.org/plugins/eq",
    name: "Parametric EQ",
    category: "EQ",
    author: "AudioCore DSP",
    description: "4-band fully parametric channel equalizer with shelf modes",
    source_type: "builtin",
    is_live_dsp: true,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "low_freq", name: "Low Freq", unit: "Hz", min_val: 20, max_val: 500, default_val: 80, step: 1, is_toggle: false },
      { id: "low_gain", name: "Low Gain", unit: "dB", min_val: -18, max_val: 18, default_val: 0, step: 0.5, is_toggle: false },
      { id: "mid1_freq", name: "Mid1 Freq", unit: "Hz", min_val: 100, max_val: 2000, default_val: 400, step: 5, is_toggle: false },
      { id: "mid1_gain", name: "Mid1 Gain", unit: "dB", min_val: -18, max_val: 18, default_val: 0, step: 0.5, is_toggle: false },
      { id: "mid2_freq", name: "Mid2 Freq", unit: "Hz", min_val: 400, max_val: 8000, default_val: 2500, step: 10, is_toggle: false },
      { id: "mid2_gain", name: "Mid2 Gain", unit: "dB", min_val: -18, max_val: 18, default_val: 0, step: 0.5, is_toggle: false },
      { id: "high_freq", name: "High Freq", unit: "Hz", min_val: 2000, max_val: 20000, default_val: 10000, step: 50, is_toggle: false },
      { id: "high_gain", name: "High Gain", unit: "dB", min_val: -18, max_val: 18, default_val: 0, step: 0.5, is_toggle: false },
    ],
  },
  {
    uri: "http://audiocore.org/plugins/reverb",
    name: "Plate & Hall Reverb",
    category: "Reverb",
    author: "AudioCore DSP",
    description: "Acoustic reverb processor (Room, Hall, Plate, Ambience)",
    source_type: "builtin",
    is_live_dsp: true,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "decay", name: "Decay Time", unit: "s", min_val: 0.2, max_val: 12, default_val: 2.2, step: 0.1, is_toggle: false },
      { id: "predelay", name: "Pre Delay", unit: "ms", min_val: 0, max_val: 250, default_val: 20, step: 1, is_toggle: false },
      { id: "damping", name: "High Damp", unit: "%", min_val: 0, max_val: 1, default_val: 0.45, step: 0.05, is_toggle: false },
      { id: "width", name: "Stereo Width", unit: "%", min_val: 0, max_val: 1, default_val: 0.85, step: 0.05, is_toggle: false },
      { id: "mix", name: "Dry/Wet Mix", unit: "%", min_val: 0, max_val: 1, default_val: 0.3, step: 0.01, is_toggle: false },
      { id: "low_cut", name: "Input HPF", unit: "Hz", min_val: 20, max_val: 1000, default_val: 100, step: 5, is_toggle: false },
      { id: "high_cut", name: "Output LPF", unit: "Hz", min_val: 1000, max_val: 20000, default_val: 10000, step: 100, is_toggle: false },
      { id: "diffusion", name: "Diffusion", unit: "%", min_val: 0, max_val: 1, default_val: 0.75, step: 0.05, is_toggle: false },
      { id: "room_type", name: "Room Preset", unit: "", min_val: 0, max_val: 3, default_val: 1, step: 1, is_toggle: false },
    ],
  },
  {
    uri: "http://audiocore.org/plugins/delay",
    name: "Stereo Echo Delay",
    category: "Delay",
    author: "AudioCore DSP",
    description: "Dual-channel stereo delay with tempo sync, note divisions, and ping-pong crossfeed",
    source_type: "builtin",
    is_live_dsp: true,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "time_l", name: "Delay Time L", unit: "ms", min_val: 10, max_val: 2000, default_val: 320, step: 5, is_toggle: false },
      { id: "time_r", name: "Delay Time R", unit: "ms", min_val: 10, max_val: 2000, default_val: 480, step: 5, is_toggle: false },
      { id: "feedback", name: "Feedback", unit: "%", min_val: 0, max_val: 0.95, default_val: 0.35, step: 0.01, is_toggle: false },
      { id: "tone", name: "High Cut", unit: "Hz", min_val: 500, max_val: 16000, default_val: 6500, step: 50, is_toggle: false },
      { id: "mix", name: "Dry/Wet Mix", unit: "%", min_val: 0, max_val: 1, default_val: 0.25, step: 0.01, is_toggle: false },
      { id: "low_cut", name: "Low Cut", unit: "Hz", min_val: 20, max_val: 1000, default_val: 80, step: 5, is_toggle: false },
      { id: "width", name: "Stereo Width", unit: "%", min_val: 0, max_val: 1, default_val: 0.85, step: 0.05, is_toggle: false },
      { id: "sync_en", name: "Tempo Sync", unit: "", min_val: 0, max_val: 1, default_val: 0, step: 1, is_toggle: true },
      { id: "bpm", name: "Tempo BPM", unit: "BPM", min_val: 30, max_val: 300, default_val: 120, step: 1, is_toggle: false },
      { id: "sync_div", name: "Sync Div", unit: "", min_val: 0, max_val: 6, default_val: 2, step: 1, is_toggle: false },
      { id: "link_lr", name: "Link L/R", unit: "", min_val: 0, max_val: 1, default_val: 0, step: 1, is_toggle: true },
    ],
  },
  {
    uri: "http://audiocore.org/plugins/afs",
    name: "Auto Feedback Suppressor",
    category: "AFS",
    author: "AudioCore DSP",
    description: "Realtime narrowband feedback detector with 8 precision notch filters",
    source_type: "builtin",
    is_live_dsp: true,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "sensitivity", name: "Sensitivity", unit: "%", min_val: 0, max_val: 1, default_val: 0.75, step: 0.05, is_toggle: false },
      { id: "max_notches", name: "Max Notches", unit: "", min_val: 1, max_val: 16, default_val: 8, step: 1, is_toggle: false },
      { id: "max_depth", name: "Notch Depth", unit: "dB", min_val: -24, max_val: -6, default_val: -18, step: 0.5, is_toggle: false },
      { id: "q", name: "Notch Q", unit: "", min_val: 5, max_val: 40, default_val: 15, step: 1, is_toggle: false },
      { id: "attack", name: "Attack", unit: "ms", min_val: 5, max_val: 200, default_val: 20, step: 5, is_toggle: false },
      { id: "hold", name: "Hold Time", unit: "ms", min_val: 100, max_val: 10000, default_val: 3000, step: 100, is_toggle: false },
      { id: "release", name: "Release", unit: "ms", min_val: 100, max_val: 5000, default_val: 1000, step: 100, is_toggle: false },
    ],
  },
  {
    uri: "http://audiocore.org/plugins/limiter",
    name: "Brickwall Limiter",
    category: "Limiter",
    author: "AudioCore DSP",
    description: "Lookahead output peak protection limiter",
    source_type: "builtin",
    is_live_dsp: true,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "threshold", name: "Threshold", unit: "dB", min_val: -24, max_val: 0, default_val: -0.5, step: 0.1, is_toggle: false },
      { id: "ceiling", name: "Ceiling", unit: "dB", min_val: -12, max_val: 0, default_val: -0.1, step: 0.1, is_toggle: false },
      { id: "release", name: "Release", unit: "ms", min_val: 5, max_val: 500, default_val: 50, step: 1, is_toggle: false },
      { id: "lookahead", name: "Lookahead", unit: "ms", min_val: 0, max_val: 10, default_val: 2, step: 0.1, is_toggle: false },
    ],
  },
  {
    uri: "http://audiocore.org/plugins/gate",
    name: "Expander / Gate",
    category: "Dynamics",
    author: "AudioCore DSP",
    description: "Fast downward expander and noise gate with hold timer",
    source_type: "builtin",
    is_live_dsp: true,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "thresh", name: "Threshold", unit: "dB", min_val: -80, max_val: 0, default_val: -48, step: 0.5, is_toggle: false },
      { id: "range", name: "Range", unit: "dB", min_val: -80, max_val: 0, default_val: -60, step: 1, is_toggle: false },
      { id: "attack", name: "Attack", unit: "ms", min_val: 0.1, max_val: 100, default_val: 5, step: 0.5, is_toggle: false },
      { id: "hold", name: "Hold", unit: "ms", min_val: 0, max_val: 500, default_val: 50, step: 5, is_toggle: false },
      { id: "release", name: "Release", unit: "ms", min_val: 10, max_val: 1000, default_val: 120, step: 5, is_toggle: false },
    ],
  },
  {
    uri: "http://audiocore.org/plugins/chorus",
    name: "Stereo Chorus",
    category: "Modulation",
    author: "AudioCore DSP",
    description: "Multi-voice chorus with quadrature LFO and stereo spread (catalog metadata)",
    source_type: "builtin",
    is_live_dsp: false,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "rate", name: "Mod Rate", unit: "Hz", min_val: 0.05, max_val: 10, default_val: 0.65, step: 0.05, is_toggle: false },
      { id: "depth", name: "Mod Depth", unit: "%", min_val: 0, max_val: 1, default_val: 0.45, step: 0.01, is_toggle: false },
      { id: "predelay", name: "Voice Delay", unit: "ms", min_val: 1, max_val: 50, default_val: 12, step: 0.5, is_toggle: false },
      { id: "feedback", name: "Feedback", unit: "%", min_val: 0, max_val: 0.9, default_val: 0.2, step: 0.01, is_toggle: false },
      { id: "mix", name: "Mix", unit: "%", min_val: 0, max_val: 1, default_val: 0.35, step: 0.01, is_toggle: false },
    ],
  },
  {
    uri: "http://audiocore.org/plugins/saturation",
    name: "Tube Saturation",
    category: "Saturation",
    author: "AudioCore DSP",
    description: "Triode harmonics and soft clipping warmth with tone tilt (catalog metadata)",
    source_type: "builtin",
    is_live_dsp: false,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "drive", name: "Drive", unit: "dB", min_val: 0, max_val: 36, default_val: 8, step: 0.5, is_toggle: false },
      { id: "bias", name: "Bias", unit: "%", min_val: -1, max_val: 1, default_val: 0, step: 0.05, is_toggle: false },
      { id: "warmth", name: "Warmth", unit: "%", min_val: 0, max_val: 1, default_val: 0.5, step: 0.01, is_toggle: false },
      { id: "output", name: "Output Trim", unit: "dB", min_val: -18, max_val: 12, default_val: -4, step: 0.5, is_toggle: false },
      { id: "mix", name: "Dry/Wet Mix", unit: "%", min_val: 0, max_val: 1, default_val: 0.5, step: 0.01, is_toggle: false },
    ],
  },
  {
    uri: "http://prismix.audio/plugins/overdrive",
    name: "PRISMIX Overdrive (LV2)",
    category: "LV2 / Distortion",
    author: "PRISMIX",
    description: "Bundled native LV2 overdrive processor from prismix_overdrive.lv2",
    source_type: "lv2",
    is_live_dsp: true,
    supports_mono: true,
    supports_stereo: true,
    parameters: [
      { id: "drive", name: "Drive", unit: "", min_val: 0, max_val: 1, default_val: 0.45, step: 0.01, is_toggle: false },
      { id: "tone", name: "Tone", unit: "", min_val: 0, max_val: 1, default_val: 0.6, step: 0.01, is_toggle: false },
      { id: "level", name: "Level", unit: "", min_val: 0, max_val: 2, default_val: 1.0, step: 0.05, is_toggle: false },
    ],
  },
];
