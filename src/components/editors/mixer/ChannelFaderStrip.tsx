"use client";

import React, { useRef } from "react";
import { faderToDb, formatPan, type PrismixStrip } from "./types";

interface ChannelFaderStripProps {
  strip: PrismixStrip;
  badgeLabel: string;
  selected: boolean;
  accentColor?: "gold" | "cyan" | "green";
  onSelect: () => void;
  onChange: (patch: Partial<PrismixStrip>) => void;
}

export function ChannelFaderStrip({
  strip,
  badgeLabel,
  selected,
  accentColor = "gold",
  onSelect,
  onChange,
}: ChannelFaderStripProps) {
  const trackRef = useRef<HTMLDivElement>(null);

  const updateFaderFromPointer = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = 1 - (clientY - rect.top) / rect.height;
    const clamped = Math.max(0, Math.min(1, Math.round(ratio * 1000) / 1000));
    onChange({ fader: clamped });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    onSelect();
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFaderFromPointer(e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    updateFaderFromPointer(e.clientY);
  };

  const borderClass = selected
    ? accentColor === "cyan"
      ? "border-[var(--accent-secondary)] ring-1 ring-[var(--accent-secondary)]/40"
      : accentColor === "green"
        ? "border-[var(--status-green)] ring-1 ring-[var(--status-green)]/40"
        : "border-[var(--accent-primary)] ring-1 ring-[var(--accent-primary)]/40"
    : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]";

  const faderPercent = Math.max(0, Math.min(100, strip.fader * 100));
  const panValue = strip.pan ?? 0.5;
  const gainValue = strip.gain ?? 0.5;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`neu-surface flex w-[112px] shrink-0 cursor-pointer flex-col justify-between rounded-md border bg-[var(--surface-2)] p-2 transition-colors select-none ${borderClass}`}
    >
      {/* Top Strip Header */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-1">
          <span className="font-mono text-[10px] font-semibold tracking-wider text-[var(--text-secondary)]">
            {badgeLabel}
          </span>
          <span className="rounded bg-[var(--surface-3)] px-1 py-0.5 font-mono text-[9px] text-[var(--text-muted)]">
            {strip.format === 1 ? "ST" : "M"}
          </span>
        </div>

        {/* Editable Channel Name */}
        <input
          type="text"
          maxLength={31}
          value={strip.name}
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
          }}
          onChange={(e) => onChange({ name: e.target.value })}
          className="neu-inset h-6 w-full rounded px-1.5 text-center text-[11px] font-medium text-[var(--text-primary)] focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)]"
        />

        {/* Quick Status Pills */}
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            title="High-Pass Filter"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
              onChange({ hpf_on: !strip.hpf_on });
            }}
            className={`rounded py-0.5 font-mono text-[9px] font-semibold transition-colors ${
              strip.hpf_on
                ? "bg-[var(--accent-primary-muted)] text-[var(--accent-primary)] border border-[var(--accent-primary)]/40"
                : "bg-[var(--surface-3)] text-[var(--text-muted)] border border-transparent"
            }`}
          >
            HPF
          </button>
          <button
            type="button"
            title="Polarity Invert"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
              onChange({ polarity_inverted: !strip.polarity_inverted });
            }}
            className={`rounded py-0.5 font-mono text-[9px] font-semibold transition-colors ${
              strip.polarity_inverted
                ? "bg-[var(--status-amber-bg)] text-[var(--status-amber)] border border-[var(--status-amber)]/40"
                : "bg-[var(--surface-3)] text-[var(--text-muted)] border border-transparent"
            }`}
          >
            Ø
          </button>
          <button
            type="button"
            title="+48V Phantom Power"
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
              onChange({ phantom_on: !strip.phantom_on });
            }}
            className={`rounded py-0.5 font-mono text-[9px] font-semibold transition-colors ${
              strip.phantom_on
                ? "bg-[var(--status-red-bg)] text-[var(--status-red)] border border-[var(--status-red)]/40"
                : "bg-[var(--surface-3)] text-[var(--text-muted)] border border-transparent"
            }`}
          >
            48V
          </button>
        </div>

        {/* Gain Mini Slider */}
        <div className="space-y-0.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--text-muted)]">
            <span>GAIN</span>
            <span>{Math.round(gainValue * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={gainValue}
            onChange={(e) => onChange({ gain: Number(e.target.value) })}
            className="h-1.5 w-full cursor-pointer accent-[var(--accent-secondary)]"
          />
        </div>

        {/* Pan Mini Slider */}
        <div className="space-y-0.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between font-mono text-[9px] text-[var(--text-muted)]">
            <span>PAN</span>
            <span className="text-[var(--text-secondary)]">{formatPan(panValue)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={panValue}
            onChange={(e) => onChange({ pan: Number(e.target.value) })}
            className="h-1.5 w-full cursor-pointer accent-[var(--accent-primary)]"
          />
        </div>
      </div>

      {/* MUTE / SOLO */}
      <div className="my-2 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
            onChange({ mute: !strip.mute });
          }}
          className={`rounded border py-1 font-mono text-[10px] font-bold tracking-wider transition-colors ${
            strip.mute
              ? "border-[var(--status-red)] bg-[var(--status-red)] text-white shadow-[0_0_8px_rgba(239,68,68,0.45)]"
              : "border-[var(--border-strong)] bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          MUTE
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect();
            onChange({ solo: !strip.solo });
          }}
          className={`rounded border py-1 font-mono text-[10px] font-bold tracking-wider transition-colors ${
            strip.solo
              ? "border-[var(--status-amber)] bg-[var(--status-amber)] text-black shadow-[0_0_8px_rgba(245,158,11,0.45)]"
              : "border-[var(--border-strong)] bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          SOLO
        </button>
      </div>

      {/* Hardware Vertical Fader */}
      <div className="flex flex-col items-center gap-1.5">
        <div className="flex h-40 w-full items-center justify-center gap-1.5">
          {/* dB Scale Ticks */}
          <div className="flex h-full flex-col justify-between py-1 font-mono text-[8px] text-[var(--text-muted)]">
            <span>+10</span>
            <span>0</span>
            <span>-10</span>
            <span>-25</span>
            <span>-∞</span>
          </div>

          {/* Fader Track */}
          <div
            ref={trackRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            className="neu-inset relative h-full w-8 cursor-ns-resize touch-none rounded bg-[#050505]"
          >
            {/* Center rail */}
            <div className="absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2 bg-[var(--border-strong)]" />
            {/* Unity 0dB marker (86%) */}
            <div
              className="absolute inset-x-1 h-px bg-[var(--accent-primary)]/45"
              style={{ bottom: "86%" }}
            />
            {/* Active fill */}
            <div
              className="absolute bottom-1 left-1/2 w-1 -translate-x-1/2 rounded-full bg-[var(--accent-primary)]/50"
              style={{ height: `calc(${faderPercent}% - 4px)` }}
            />
            {/* Metallic Fader Cap */}
            <div
              className="neu-control absolute left-1/2 h-5 w-7 -translate-x-1/2 translate-y-1/2 rounded-sm border border-[#4a4a44] bg-gradient-to-b from-[#3a3a36] via-[#232320] to-[#151513]"
              style={{ bottom: `clamp(10px, ${faderPercent}%, calc(100% - 10px))` }}
            >
              <div className="absolute inset-x-1 top-1/2 h-0.5 -translate-y-1/2 bg-[var(--accent-primary)]" />
            </div>
          </div>
        </div>

        {/* dB Readout */}
        <div className="neu-inset w-full rounded py-0.5 text-center font-mono text-[10px] font-semibold text-[var(--text-primary)]">
          {faderToDb(strip.fader)}
        </div>
      </div>
    </div>
  );
}
