"use client";

import React, { useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { InsetPanel } from "@/components/ui/NeumorphicSurface";
import {
  FILTER_TYPE_LABELS,
  GEQ_BAND_FREQS,
  faderToDb,
  formatPan,
  normalizeStrip,
  type AuxSendState,
  type EqBand,
  type FxSlotState,
  type PrismixStrip,
} from "./types";

interface StripInspectorProps {
  strip: PrismixStrip;
  stripTitle: string;
  isMaster?: boolean;
  onChange: (patch: Partial<PrismixStrip>) => void;
}

type InspectorTab = "preamp" | "eq" | "dynamics" | "sends_fx";

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function ToggleChip({
  label,
  active,
  tone = "gold",
  onClick,
  disabled = false,
}: {
  label: string;
  active: boolean;
  tone?: "gold" | "cyan" | "green" | "red" | "amber";
  onClick: () => void;
  disabled?: boolean;
}) {
  const activeClass =
    tone === "red"
      ? "border-[var(--status-red)] bg-[var(--status-red-bg)] text-[var(--status-red)]"
      : tone === "amber"
        ? "border-[var(--status-amber)] bg-[var(--status-amber-bg)] text-[var(--status-amber)]"
        : tone === "green"
          ? "border-[var(--status-green)] bg-[var(--status-green-bg)] text-[var(--status-green)]"
          : tone === "cyan"
            ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]"
            : "border-[var(--accent-primary)] bg-[var(--accent-primary-muted)] text-[var(--accent-primary)]";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors disabled:opacity-40 ${
        active
          ? activeClass
          : "border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      }`}
    >
      {label}
    </button>
  );
}

function ParamSlider({
  label,
  value,
  min,
  max,
  step = 0.01,
  unit = "",
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  display?: string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-[var(--text-secondary)]">{label}</span>
        <span className="font-mono text-[var(--text-primary)]">
          {display ?? `${Number(value.toFixed(step >= 1 ? 0 : 2))}${unit}`}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value), min, max))}
          className="h-1.5 flex-1 cursor-pointer accent-[var(--accent-primary)]"
        />
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={Number(value.toFixed(step >= 1 ? 0 : 2))}
          onChange={(e) => onChange(clamp(Number(e.target.value), min, max))}
          className="neu-inset h-6 w-16 rounded px-1.5 text-right font-mono text-[11px] text-[var(--text-primary)]"
        />
      </div>
    </div>
  );
}

function EqCurveSvg({
  bands,
  hpfOn,
  hpfFreq,
  eqBypass,
}: {
  bands: EqBand[];
  hpfOn: boolean;
  hpfFreq: number;
  eqBypass: boolean;
}) {
  const pathD = useMemo(() => {
    const width = 560;
    const height = 110;
    const midY = height / 2;
    const points: string[] = [];
    const steps = 96;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const freq = 20 * Math.pow(1000, t); // 20 Hz .. 20 kHz
      let db = 0;

      if (!eqBypass) {
        if (hpfOn && freq < hpfFreq) {
          const octavesBelow = Math.log2(hpfFreq / freq);
          db -= Math.min(24, octavesBelow * 12);
        }

        for (const band of bands) {
          if (!band.enabled) continue;
          const ratio = freq / Math.max(20, band.freq);
          const logDist = Math.log2(ratio);
          const q = Math.max(0.2, band.q);

          if (band.filter_type === 1) {
            // Bell
            const widthOct = 1 / q;
            db += band.gain * Math.exp(-0.5 * Math.pow(logDist / Math.max(0.15, widthOct), 2));
          } else if (band.filter_type === 0) {
            // Low Shelf
            const slope = 1 / (1 + Math.exp(logDist * q * 3));
            db += band.gain * slope;
          } else if (band.filter_type === 2) {
            // High Shelf
            const slope = 1 / (1 + Math.exp(-logDist * q * 3));
            db += band.gain * slope;
          } else if (band.filter_type === 3 && freq < band.freq) {
            // HPF
            db -= Math.min(24, Math.log2(band.freq / freq) * 12);
          } else if (band.filter_type === 4 && freq > band.freq) {
            // LPF
            db -= Math.min(24, Math.log2(freq / band.freq) * 12);
          }
        }
      }

      const clampedDb = clamp(db, -24, 24);
      const x = (t * width).toFixed(1);
      const y = (midY - (clampedDb / 24) * (height * 0.42)).toFixed(1);
      points.push(`${i === 0 ? "M" : "L"}${x},${y}`);
    }
    return points.join(" ");
  }, [bands, hpfOn, hpfFreq, eqBypass]);

  return (
    <div className="neu-inset relative overflow-hidden rounded bg-[#050505] p-2">
      <svg viewBox="0 0 560 110" className="h-28 w-full">
        {/* Grid lines */}
        {[20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].map((f) => {
          const x = (Math.log10(f / 20) / 3) * 560;
          return (
            <line
              key={f}
              x1={x}
              y1={0}
              x2={x}
              y2={110}
              stroke="rgba(255,255,255,0.06)"
              strokeWidth={1}
            />
          );
        })}
        <line x1={0} y1={55} x2={560} y2={55} stroke="rgba(255,255,255,0.14)" strokeWidth={1} />
        <line x1={0} y1={28} x2={560} y2={28} stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
        <line x1={0} y1={82} x2={560} y2={82} stroke="rgba(255,255,255,0.05)" strokeWidth={1} />
        <path
          d={pathD}
          fill="none"
          stroke={eqBypass ? "#666" : "var(--accent-primary)"}
          strokeWidth={2.2}
          strokeLinejoin="round"
        />
      </svg>
      <div className="mt-1 flex justify-between px-1 font-mono text-[9px] text-[var(--text-muted)]">
        <span>20Hz</span>
        <span>100Hz</span>
        <span>500Hz</span>
        <span>1kHz</span>
        <span>5kHz</span>
        <span>20kHz</span>
      </div>
    </div>
  );
}

export function StripInspector({ strip: rawStrip, stripTitle, isMaster = false, onChange }: StripInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>("preamp");
  const strip = useMemo(() => normalizeStrip(rawStrip), [rawStrip]);

  const updateEqBand = (idx: number, patch: Partial<EqBand>) => {
    const next = (strip.eq_bands ?? []).map((b, i) => (i === idx ? { ...b, ...patch } : b));
    onChange({ eq_bands: next });
  };

  const updateGeqBand = (idx: number, val: number) => {
    const next = [...(strip.geq_gains ?? Array.from({ length: 31 }, () => 0))];
    next[idx] = clamp(val, -15, 15);
    onChange({ geq_gains: next });
  };

  const updateSend = (idx: number, patch: Partial<AuxSendState>) => {
    const next = (strip.sends ?? []).map((s, i) => (i === idx ? { ...s, ...patch } : s));
    onChange({ sends: next });
  };

  const updateFxSlot = (idx: number, patch: Partial<FxSlotState>) => {
    const next = (strip.fx_rack ?? []).map((slot, i) => (i === idx ? { ...slot, ...patch } : slot));
    onChange({ fx_rack: next });
  };

  const addFxSlot = () => {
    const next: FxSlotState[] = [
      ...(strip.fx_rack ?? []),
      {
        uri: "urn:prismix:fx:reverb",
        bypassed: false,
        enabled: true,
        parameters: { mix: 0.25, decay: 1.8 },
      },
    ];
    onChange({ fx_rack: next });
  };

  const removeFxSlot = (idx: number) => {
    onChange({ fx_rack: (strip.fx_rack ?? []).filter((_, i) => i !== idx) });
  };

  const dcaMask = strip.dca_assign_mask ?? 0;
  const toggleDcaBit = (bit: number) => {
    onChange({ dca_assign_mask: dcaMask ^ (1 << bit) });
  };

  const busAssign = strip.bus_assign ?? [false, false, false, false];
  const toggleBusAssign = (idx: number) => {
    const next = [...busAssign];
    while (next.length <= idx) next.push(false);
    next[idx] = !next[idx];
    onChange({ bus_assign: next });
  };

  return (
    <InsetPanel padding="md" className="space-y-4">
      {/* Inspector Header + Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--accent-primary)]">
              {stripTitle}
            </span>
            <span className="text-sm font-semibold text-[var(--text-primary)]">{strip.name}</span>
          </div>
          <p className="font-mono text-[11px] text-[var(--text-muted)]">
            Fader {faderToDb(strip.fader)} · Pan {formatPan(strip.pan)} · Input {strip.input_label || "UNASSIGNED"}
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 rounded-md bg-[var(--surface-1)] p-1">
          {(
            [
              ["preamp", "Preamp & Routing"],
              ["eq", "EQ & 31-Band GEQ"],
              ["dynamics", "Dynamics & Delay"],
              ["sends_fx", "Aux Sends & FX"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                tab === key
                  ? "neu-control text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PREAMP & ROUTING */}
      {tab === "preamp" ? (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Identity & Preamp */}
          <div className="space-y-3 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Preamp & Input
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>Strip Name</span>
                <input
                  type="text"
                  maxLength={31}
                  value={strip.name}
                  onChange={(e) => onChange({ name: e.target.value })}
                  className="neu-inset h-7 w-full rounded px-2 text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>Input Label</span>
                <input
                  type="text"
                  maxLength={31}
                  value={strip.input_label ?? ""}
                  onChange={(e) => onChange({ input_label: e.target.value })}
                  className="neu-inset h-7 w-full rounded px-2 text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>Format</span>
                <select
                  value={strip.format ?? 0}
                  onChange={(e) => onChange({ format: Number(e.target.value) })}
                  className="neu-inset h-7 w-full rounded px-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value={0}>Mono</option>
                  <option value={1}>Stereo</option>
                </select>
              </label>
              <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>Src L Idx</span>
                <input
                  type="number"
                  value={strip.input_source_index ?? -1}
                  onChange={(e) => onChange({ input_source_index: Number(e.target.value) })}
                  className="neu-inset h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>Src R Idx</span>
                <input
                  type="number"
                  value={strip.input_source_index_r ?? -1}
                  onChange={(e) => onChange({ input_source_index_r: Number(e.target.value) })}
                  className="neu-inset h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <ToggleChip
                label="MUTE"
                active={strip.mute}
                tone="red"
                onClick={() => onChange({ mute: !strip.mute })}
              />
              <ToggleChip
                label="SOLO"
                active={strip.solo}
                tone="amber"
                onClick={() => onChange({ solo: !strip.solo })}
              />
              <ToggleChip
                label="Ø Polarity"
                active={Boolean(strip.polarity_inverted)}
                tone="amber"
                onClick={() => onChange({ polarity_inverted: !strip.polarity_inverted })}
              />
              <ToggleChip
                label="+48V"
                active={Boolean(strip.phantom_on)}
                tone="red"
                onClick={() => onChange({ phantom_on: !strip.phantom_on })}
              />
              <ToggleChip
                label="HPF On"
                active={Boolean(strip.hpf_on)}
                tone="gold"
                onClick={() => onChange({ hpf_on: !strip.hpf_on })}
              />
            </div>
          </div>

          {/* Levels & HPF */}
          <div className="space-y-3 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Levels & Filter
            </h4>
            <ParamSlider
              label="Preamp Gain"
              value={strip.gain ?? 0.5}
              min={0}
              max={1}
              step={0.01}
              onChange={(val) => onChange({ gain: val })}
            />
            <ParamSlider
              label="Fader"
              value={strip.fader}
              min={0}
              max={1}
              step={0.005}
              display={faderToDb(strip.fader)}
              onChange={(val) => onChange({ fader: val })}
            />
            <ParamSlider
              label="Return Gain"
              value={strip.return_gain ?? 0.86}
              min={0}
              max={1}
              step={0.01}
              display={faderToDb(strip.return_gain ?? 0.86)}
              onChange={(val) => onChange({ return_gain: val })}
            />
            <ParamSlider
              label="Pan"
              value={strip.pan}
              min={0}
              max={1}
              step={0.01}
              display={formatPan(strip.pan)}
              onChange={(val) => onChange({ pan: val })}
            />
            <ParamSlider
              label="HPF Frequency"
              value={strip.hpf_frequency ?? 80}
              min={20}
              max={20000}
              step={1}
              unit=" Hz"
              onChange={(val) => onChange({ hpf_frequency: val })}
            />
          </div>

          {/* Output & Bus Assignment */}
          <div className="space-y-3 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Routing & Groups
            </h4>
            <div className="flex flex-wrap gap-1.5">
              <ToggleChip
                label="Route to Main LR"
                active={Boolean(strip.route_to_main)}
                tone="green"
                onClick={() => onChange({ route_to_main: !strip.route_to_main })}
              />
              <ToggleChip
                label={strip.meter_post_fader ? "Meter: Post-Fader" : "Meter: Pre-Fader"}
                active={Boolean(strip.meter_post_fader)}
                tone="cyan"
                onClick={() => onChange({ meter_post_fader: !strip.meter_post_fader })}
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>Output Route</span>
                <select
                  value={strip.output_route ?? 1}
                  onChange={(e) => onChange({ output_route: Number(e.target.value) })}
                  className="neu-inset h-7 w-full rounded px-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value={0}>None</option>
                  <option value={1}>Main LR</option>
                  <option value={2}>Bus</option>
                  <option value={3}>Omni</option>
                </select>
              </label>
              <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>Out Idx</span>
                <input
                  type="number"
                  min={0}
                  value={strip.output_route_index ?? 0}
                  onChange={(e) => onChange({ output_route_index: Math.max(0, Number(e.target.value)) })}
                  className="neu-inset h-7 w-full rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                />
              </label>
              <label className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                <span>Group Bus</span>
                <select
                  value={strip.group_bus_assign ?? -1}
                  onChange={(e) => onChange({ group_bus_assign: Number(e.target.value) })}
                  className="neu-inset h-7 w-full rounded px-1.5 text-xs text-[var(--text-primary)]"
                >
                  <option value={-1}>None</option>
                  <option value={0}>Group 1</option>
                  <option value={1}>Group 2</option>
                  <option value={2}>Group 3</option>
                  <option value={3}>Group 4</option>
                </select>
              </label>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">DCA Assign</span>
              <div className="flex flex-wrap gap-1">
                {[0, 1, 2, 3, 4, 5, 6, 7].map((bit) => (
                  <ToggleChip
                    key={bit}
                    label={`DCA ${bit + 1}`}
                    active={(dcaMask & (1 << bit)) !== 0}
                    tone="gold"
                    onClick={() => toggleDcaBit(bit)}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] text-[var(--text-secondary)]">Bus Assign</span>
              <div className="flex flex-wrap gap-1">
                {busAssign.map((assigned, idx) => (
                  <ToggleChip
                    key={idx}
                    label={`BUS ${idx + 1}`}
                    active={assigned}
                    tone="cyan"
                    onClick={() => toggleBusAssign(idx)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 2: PARAMETRIC EQ & 31-BAND GEQ */}
      {tab === "eq" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <ToggleChip
                label={strip.eq_bypass ? "PEQ Bypassed" : "PEQ Active"}
                active={!strip.eq_bypass}
                tone="green"
                onClick={() => onChange({ eq_bypass: !strip.eq_bypass })}
              />
              <ToggleChip
                label={strip.geq_mode_active ? "GEQ Mode: ON" : "GEQ Mode: OFF"}
                active={Boolean(strip.geq_mode_active)}
                tone="cyan"
                onClick={() => onChange({ geq_mode_active: !strip.geq_mode_active })}
              />
              <ToggleChip
                label={strip.geq_bypass ? "GEQ Bypassed" : "GEQ Active"}
                active={!strip.geq_bypass}
                tone="gold"
                onClick={() => onChange({ geq_bypass: !strip.geq_bypass })}
              />
            </div>

            <button
              type="button"
              onClick={() => onChange({ geq_gains: Array.from({ length: 31 }, () => 0) })}
              className="rounded border border-[var(--border-strong)] bg-[var(--surface-3)] px-2.5 py-1 font-mono text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              Flatten 31-Band GEQ
            </button>
          </div>

          <EqCurveSvg
            bands={strip.eq_bands ?? []}
            hpfOn={Boolean(strip.hpf_on)}
            hpfFreq={strip.hpf_frequency ?? 80}
            eqBypass={Boolean(strip.eq_bypass)}
          />

          {/* 4 Parametric Bands */}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {(strip.eq_bands ?? []).map((band, idx) => (
              <div
                key={idx}
                className="space-y-2.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[var(--accent-primary)]">
                    BAND {idx + 1}
                  </span>
                  <ToggleChip
                    label={band.enabled ? "ON" : "OFF"}
                    active={band.enabled}
                    tone="green"
                    onClick={() => updateEqBand(idx, { enabled: !band.enabled })}
                  />
                </div>
                <label className="block space-y-1 text-[11px] text-[var(--text-secondary)]">
                  <span>Filter Type</span>
                  <select
                    value={band.filter_type}
                    onChange={(e) => updateEqBand(idx, { filter_type: Number(e.target.value) })}
                    className="neu-inset h-7 w-full rounded px-2 text-xs text-[var(--text-primary)]"
                  >
                    {Object.entries(FILTER_TYPE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={Number(k)}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>
                <ParamSlider
                  label="Freq"
                  value={band.freq}
                  min={20}
                  max={20000}
                  step={1}
                  unit=" Hz"
                  onChange={(val) => updateEqBand(idx, { freq: val })}
                />
                <ParamSlider
                  label="Gain"
                  value={band.gain}
                  min={-24}
                  max={24}
                  step={0.1}
                  unit=" dB"
                  onChange={(val) => updateEqBand(idx, { gain: val })}
                />
                <ParamSlider
                  label="Q"
                  value={band.q}
                  min={0.1}
                  max={20}
                  step={0.1}
                  onChange={(val) => updateEqBand(idx, { q: val })}
                />
              </div>
            ))}
          </div>

          {/* 31-Band Graphic EQ */}
          <div className="space-y-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                31-Band Graphic EQ (-15 dB to +15 dB)
              </span>
            </div>
            <div className="overflow-x-auto pb-1">
              <div className="flex min-w-[780px] items-end justify-between gap-1">
                {GEQ_BAND_FREQS.map((freqLabel, idx) => {
                  const val = strip.geq_gains?.[idx] ?? 0;
                  return (
                    <div key={freqLabel} className="flex w-6 flex-col items-center gap-1">
                      <span className="font-mono text-[9px] text-[var(--text-secondary)]">
                        {val > 0 ? `+${val.toFixed(0)}` : val.toFixed(0)}
                      </span>
                      <input
                        type="range"
                        min={-15}
                        max={15}
                        step={0.5}
                        value={val}
                        onChange={(e) => updateGeqBand(idx, Number(e.target.value))}
                        className="h-24 w-3 cursor-pointer accent-[var(--accent-secondary)] [writing-mode:vertical-lr] [direction:rtl]"
                      />
                      <span className="font-mono text-[8px] text-[var(--text-muted)]">{freqLabel}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 3: DYNAMICS, LIMITER, SIDECHAIN, SPEAKER DELAY */}
      {tab === "dynamics" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {/* Compressor */}
          <div className="space-y-2.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <div className="flex items-center justify-between">
              <h4 className="font-mono text-xs font-semibold uppercase text-[var(--accent-primary)]">
                Compressor
              </h4>
              <ToggleChip
                label={strip.compressor?.bypass ? "BYPASSED" : "ACTIVE"}
                active={!strip.compressor?.bypass}
                tone="green"
                onClick={() =>
                  onChange({
                    compressor: { ...strip.compressor!, bypass: !strip.compressor?.bypass },
                  })
                }
              />
            </div>
            <ParamSlider
              label="Threshold"
              value={strip.compressor!.threshold}
              min={-60}
              max={0}
              step={0.5}
              unit=" dB"
              onChange={(v) => onChange({ compressor: { ...strip.compressor!, threshold: v } })}
            />
            <ParamSlider
              label="Ratio"
              value={strip.compressor!.ratio}
              min={1}
              max={100}
              step={0.5}
              display={`${strip.compressor!.ratio.toFixed(1)}:1`}
              onChange={(v) => onChange({ compressor: { ...strip.compressor!, ratio: v } })}
            />
            <ParamSlider
              label="Attack"
              value={strip.compressor!.attack}
              min={0.1}
              max={500}
              step={0.5}
              unit=" ms"
              onChange={(v) => onChange({ compressor: { ...strip.compressor!, attack: v } })}
            />
            <ParamSlider
              label="Release"
              value={strip.compressor!.release}
              min={1}
              max={3000}
              step={1}
              unit=" ms"
              onChange={(v) => onChange({ compressor: { ...strip.compressor!, release: v } })}
            />
            <ParamSlider
              label="Knee"
              value={strip.compressor!.knee}
              min={0}
              max={24}
              step={0.5}
              unit=" dB"
              onChange={(v) => onChange({ compressor: { ...strip.compressor!, knee: v } })}
            />
            <ParamSlider
              label="Makeup Gain"
              value={strip.compressor!.makeup}
              min={-24}
              max={24}
              step={0.5}
              unit=" dB"
              onChange={(v) => onChange({ compressor: { ...strip.compressor!, makeup: v } })}
            />
          </div>

          {/* Noise Gate */}
          <div className="space-y-2.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <div className="flex items-center justify-between">
              <h4 className="font-mono text-xs font-semibold uppercase text-[var(--accent-secondary)]">
                Noise Gate {isMaster ? "(Disabled on Master)" : ""}
              </h4>
              <ToggleChip
                label={strip.gate?.on ? "ON" : "OFF"}
                active={Boolean(strip.gate?.on) && !isMaster}
                disabled={isMaster}
                tone="cyan"
                onClick={() => onChange({ gate: { ...strip.gate!, on: !strip.gate?.on } })}
              />
            </div>
            <ParamSlider
              label="Threshold"
              value={strip.gate!.threshold}
              min={-80}
              max={0}
              step={0.5}
              unit=" dB"
              onChange={(v) => onChange({ gate: { ...strip.gate!, threshold: v } })}
            />
            <ParamSlider
              label="Range"
              value={strip.gate!.range}
              min={-80}
              max={0}
              step={0.5}
              unit=" dB"
              onChange={(v) => onChange({ gate: { ...strip.gate!, range: v } })}
            />
            <ParamSlider
              label="Attack"
              value={strip.gate!.attack}
              min={0.1}
              max={500}
              step={0.5}
              unit=" ms"
              onChange={(v) => onChange({ gate: { ...strip.gate!, attack: v } })}
            />
            <ParamSlider
              label="Hold"
              value={strip.gate!.hold}
              min={0}
              max={2000}
              step={1}
              unit=" ms"
              onChange={(v) => onChange({ gate: { ...strip.gate!, hold: v } })}
            />
            <ParamSlider
              label="Release"
              value={strip.gate!.release}
              min={1}
              max={3000}
              step={1}
              unit=" ms"
              onChange={(v) => onChange({ gate: { ...strip.gate!, release: v } })}
            />
            <ParamSlider
              label="Key Source"
              value={strip.gate!.key_source}
              min={0}
              max={9}
              step={1}
              onChange={(v) => onChange({ gate: { ...strip.gate!, key_source: Math.round(v) } })}
            />
          </div>

          {/* Limiter + Sidechain + Speaker Delay */}
          <div className="space-y-4">
            <div className="space-y-2.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-xs font-semibold uppercase text-[var(--status-red)]">
                  Limiter
                </h4>
                <ToggleChip
                  label={strip.limiter?.enabled ? "ON" : "OFF"}
                  active={Boolean(strip.limiter?.enabled)}
                  tone="red"
                  onClick={() =>
                    onChange({ limiter: { ...strip.limiter!, enabled: !strip.limiter?.enabled } })
                  }
                />
              </div>
              <ParamSlider
                label="Ceiling"
                value={strip.limiter!.ceiling_db}
                min={-24}
                max={0}
                step={0.1}
                unit=" dB"
                onChange={(v) => onChange({ limiter: { ...strip.limiter!, ceiling_db: v } })}
              />
              <ParamSlider
                label="Release"
                value={strip.limiter!.release_ms}
                min={1}
                max={2000}
                step={1}
                unit=" ms"
                onChange={(v) => onChange({ limiter: { ...strip.limiter!, release_ms: v } })}
              />
            </div>

            <div className="space-y-2.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-xs font-semibold uppercase text-[var(--text-secondary)]">
                  Sidechain Filter
                </h4>
                <ToggleChip
                  label={strip.sidechain?.enabled ? "ON" : "OFF"}
                  active={Boolean(strip.sidechain?.enabled)}
                  tone="gold"
                  onClick={() =>
                    onChange({ sidechain: { ...strip.sidechain!, enabled: !strip.sidechain?.enabled } })
                  }
                />
              </div>
              <ParamSlider
                label="Low Cut"
                value={strip.sidechain!.low}
                min={20}
                max={20000}
                step={5}
                unit=" Hz"
                onChange={(v) => onChange({ sidechain: { ...strip.sidechain!, low: v } })}
              />
              <ParamSlider
                label="High Cut"
                value={strip.sidechain!.high}
                min={20}
                max={20000}
                step={5}
                unit=" Hz"
                onChange={(v) => onChange({ sidechain: { ...strip.sidechain!, high: v } })}
              />
            </div>

            <div className="space-y-2.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-xs font-semibold uppercase text-[var(--text-secondary)]">
                  Speaker Delay
                </h4>
                <div className="flex gap-1">
                  <ToggleChip
                    label={strip.speaker_delay?.link ? "LINK" : "UNLINK"}
                    active={Boolean(strip.speaker_delay?.link)}
                    tone="cyan"
                    onClick={() =>
                      onChange({
                        speaker_delay: { ...strip.speaker_delay!, link: !strip.speaker_delay?.link },
                      })
                    }
                  />
                  <ToggleChip
                    label={strip.speaker_delay?.enabled ? "ON" : "OFF"}
                    active={Boolean(strip.speaker_delay?.enabled)}
                    tone="green"
                    onClick={() =>
                      onChange({
                        speaker_delay: {
                          ...strip.speaker_delay!,
                          enabled: !strip.speaker_delay?.enabled,
                        },
                      })
                    }
                  />
                </div>
              </div>
              <ParamSlider
                label="Left Delay"
                value={strip.speaker_delay!.left_ms}
                min={0}
                max={500}
                step={0.5}
                unit=" ms"
                onChange={(v) =>
                  onChange({
                    speaker_delay: {
                      ...strip.speaker_delay!,
                      left_ms: v,
                      right_ms: strip.speaker_delay?.link ? v : strip.speaker_delay!.right_ms,
                    },
                  })
                }
              />
              <ParamSlider
                label="Right Delay"
                value={strip.speaker_delay!.right_ms}
                min={0}
                max={500}
                step={0.5}
                unit=" ms"
                onChange={(v) =>
                  onChange({
                    speaker_delay: {
                      ...strip.speaker_delay!,
                      right_ms: v,
                      left_ms: strip.speaker_delay?.link ? v : strip.speaker_delay!.left_ms,
                    },
                  })
                }
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* TAB 4: AUX SENDS & FX RACK */}
      {tab === "sends_fx" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Aux Sends */}
          <div className="space-y-3 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
              Aux Bus Sends (1–4)
            </h4>
            <div className="space-y-3">
              {(strip.sends ?? []).map((send, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded border border-[var(--border-subtle)] bg-[var(--surface-3)] p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                      AUX {idx + 1}
                    </span>
                    <div className="flex gap-1.5">
                      <ToggleChip
                        label={send.pre_fader ? "PRE" : "POST"}
                        active={send.pre_fader}
                        tone="amber"
                        onClick={() => updateSend(idx, { pre_fader: !send.pre_fader })}
                      />
                      <ToggleChip
                        label={send.enabled ? "ON" : "OFF"}
                        active={send.enabled}
                        tone="green"
                        onClick={() => updateSend(idx, { enabled: !send.enabled })}
                      />
                    </div>
                  </div>
                  <ParamSlider
                    label="Send Level"
                    value={send.level}
                    min={0}
                    max={1}
                    step={0.01}
                    display={faderToDb(send.level)}
                    onChange={(v) => updateSend(idx, { level: v })}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* FX Rack */}
          <div className="space-y-3 rounded border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3">
            <div className="flex items-center justify-between">
              <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
                Insert FX Rack ({strip.fx_rack?.length ?? 0}/8)
              </h4>
              {(strip.fx_rack?.length ?? 0) < 8 ? (
                <button
                  type="button"
                  onClick={addFxSlot}
                  className="inline-flex items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--surface-3)] px-2 py-1 text-[11px] text-[var(--text-primary)] hover:border-[var(--accent-primary)]"
                >
                  <Plus className="h-3 w-3" /> Add FX Slot
                </button>
              ) : null}
            </div>

            {(strip.fx_rack?.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                No insert FX slots loaded on this strip.
              </p>
            ) : (
              <div className="space-y-3">
                {(strip.fx_rack ?? []).map((slot, idx) => (
                  <div
                    key={idx}
                    className="space-y-2.5 rounded border border-[var(--border-subtle)] bg-[var(--surface-3)] p-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="text"
                        value={slot.uri}
                        onChange={(e) => updateFxSlot(idx, { uri: e.target.value })}
                        className="neu-inset h-7 flex-1 rounded px-2 font-mono text-xs text-[var(--text-primary)]"
                      />
                      <div className="flex items-center gap-1">
                        <ToggleChip
                          label={slot.enabled ? "EN" : "OFF"}
                          active={slot.enabled}
                          tone="green"
                          onClick={() => updateFxSlot(idx, { enabled: !slot.enabled })}
                        />
                        <ToggleChip
                          label={slot.bypassed ? "BYP" : "ACT"}
                          active={!slot.bypassed}
                          tone="amber"
                          onClick={() => updateFxSlot(idx, { bypassed: !slot.bypassed })}
                        />
                        <button
                          type="button"
                          onClick={() => removeFxSlot(idx)}
                          className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--status-red)]"
                          title="Remove FX slot"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      {Object.entries(slot.parameters ?? {}).map(([paramKey, paramVal]) => (
                        <ParamSlider
                          key={paramKey}
                          label={paramKey}
                          value={Number(paramVal) || 0}
                          min={-100}
                          max={100}
                          step={0.01}
                          onChange={(val) =>
                            updateFxSlot(idx, {
                              parameters: { ...slot.parameters, [paramKey]: val },
                            })
                          }
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </InsetPanel>
  );
}
