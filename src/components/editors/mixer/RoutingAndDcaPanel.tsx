"use client";

import React from "react";
import { InsetPanel } from "@/components/ui/NeumorphicSurface";
import { faderToDb, type DcaGroupState, type PrismixStrip, type RoutingMatrixState } from "./types";

export function DcaGroupsPanel({
  dcaGroups,
  channels,
  onChangeDca,
}: {
  dcaGroups: DcaGroupState[];
  channels: PrismixStrip[];
  onChangeDca: (index: number, patch: Partial<DcaGroupState>) => void;
}) {
  if (dcaGroups.length === 0) {
    return (
      <InsetPanel padding="md">
        <p className="text-xs text-[var(--text-muted)]">No DCA groups present in this scene.</p>
      </InsetPanel>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {dcaGroups.map((dca, idx) => (
        <InsetPanel key={dca.id} padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[var(--accent-primary)]">
                DCA {dca.id}
              </span>
              <input
                type="text"
                maxLength={31}
                value={dca.name}
                onChange={(e) => onChangeDca(idx, { name: e.target.value })}
                className="neu-inset h-7 w-36 rounded px-2 text-xs text-[var(--text-primary)]"
              />
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => onChangeDca(idx, { mute: !dca.mute })}
                className={`rounded border px-2.5 py-1 font-mono text-[10px] font-bold ${
                  dca.mute
                    ? "border-[var(--status-red)] bg-[var(--status-red)] text-white"
                    : "border-[var(--border-strong)] bg-[var(--surface-3)] text-[var(--text-secondary)]"
                }`}
              >
                MUTE
              </button>
              <button
                type="button"
                onClick={() => onChangeDca(idx, { solo: !dca.solo })}
                className={`rounded border px-2.5 py-1 font-mono text-[10px] font-bold ${
                  dca.solo
                    ? "border-[var(--status-amber)] bg-[var(--status-amber)] text-black"
                    : "border-[var(--border-strong)] bg-[var(--surface-3)] text-[var(--text-secondary)]"
                }`}
              >
                SOLO
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="text-[var(--text-secondary)]">DCA Fader</span>
              <span className="text-[var(--text-primary)]">{faderToDb(dca.fader)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.005}
              value={dca.fader}
              onChange={(e) => onChangeDca(idx, { fader: Number(e.target.value) })}
              className="h-1.5 w-full cursor-pointer accent-[var(--accent-primary)]"
            />
          </div>

          <div className="space-y-1.5">
            <span className="text-[11px] text-[var(--text-secondary)]">Assigned Channels</span>
            <div className="flex flex-wrap gap-1.5">
              {channels.map((ch, chIdx) => {
                const bit = 1 << chIdx;
                const assigned = (dca.channel_mask & bit) !== 0;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => onChangeDca(idx, { channel_mask: dca.channel_mask ^ bit })}
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                      assigned
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary-muted)] text-[var(--accent-primary)]"
                        : "border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--text-muted)]"
                    }`}
                  >
                    #{ch.id} {ch.name}
                  </button>
                );
              })}
            </div>
          </div>
        </InsetPanel>
      ))}
    </div>
  );
}

export function RoutingMatrixPanel({
  routing,
  channels,
  onChangeRouting,
}: {
  routing: RoutingMatrixState;
  channels: PrismixStrip[];
  onChangeRouting: (next: RoutingMatrixState) => void;
}) {
  const cbMatrix = routing.channel_bus_matrix ?? [];
  const busMainLr = routing.bus_main_lr ?? [];
  const outputPatch = routing.output_patch ?? [];

  const toggleCell = (chIdx: number, busIdx: number) => {
    const nextMatrix = cbMatrix.map((row, r) =>
      r === chIdx ? row.map((val, c) => (c === busIdx ? !val : val)) : row,
    );
    onChangeRouting({ ...routing, channel_bus_matrix: nextMatrix });
  };

  const toggleBusMain = (busIdx: number) => {
    const next = busMainLr.map((val, i) => (i === busIdx ? !val : val));
    onChangeRouting({ ...routing, bus_main_lr: next });
  };

  const updateOutputPatch = (outIdx: number, val: number) => {
    const next = outputPatch.map((v, i) => (i === outIdx ? val : v));
    onChangeRouting({ ...routing, output_patch: next });
  };

  return (
    <div className="space-y-4">
      <InsetPanel padding="md" className="space-y-3 overflow-x-auto">
        <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-secondary)]">
          Channel → Bus Routing Matrix
        </h4>
        {cbMatrix.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No channel-to-bus matrix in this scene.</p>
        ) : (
          <table className="w-full text-left font-mono text-[11px]">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                <th className="py-1.5 pr-3">Channel</th>
                {cbMatrix[0]?.map((_, bIdx) => (
                  <th key={bIdx} className="px-2 py-1.5 text-center">
                    B{bIdx + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {cbMatrix.slice(0, Math.max(channels.length, cbMatrix.length)).map((row, rIdx) => (
                <tr key={rIdx}>
                  <td className="py-1.5 pr-3 text-[var(--text-primary)]">
                    #{rIdx + 1} {channels[rIdx]?.name ?? `CH ${rIdx + 1}`}
                  </td>
                  {row.map((active, cIdx) => (
                    <td key={cIdx} className="px-2 py-1 text-center">
                      <button
                        type="button"
                        onClick={() => toggleCell(rIdx, cIdx)}
                        className={`h-5 w-7 rounded border text-[10px] font-bold transition-colors ${
                          active
                            ? "border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/20 text-[var(--accent-secondary)]"
                            : "border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--text-muted)]"
                        }`}
                      >
                        {active ? "ON" : "·"}
                      </button>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </InsetPanel>

      <div className="grid gap-4 md:grid-cols-2">
        <InsetPanel padding="md" className="space-y-2.5">
          <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)]">
            Bus → Main LR
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {busMainLr.map((active, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => toggleBusMain(idx)}
                className={`rounded border px-2.5 py-1 font-mono text-[11px] font-semibold ${
                  active
                    ? "border-[var(--status-green)] bg-[var(--status-green-bg)] text-[var(--status-green)]"
                    : "border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--text-muted)]"
                }`}
              >
                BUS {idx + 1}
              </button>
            ))}
          </div>
        </InsetPanel>

        <InsetPanel padding="md" className="space-y-2.5">
          <h4 className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Physical Output Patch
          </h4>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {outputPatch.map((patchVal, idx) => (
              <label key={idx} className="space-y-1 font-mono text-[10px] text-[var(--text-secondary)]">
                <span>OUT {idx + 1}</span>
                <input
                  type="number"
                  min={0}
                  value={patchVal}
                  onChange={(e) => updateOutputPatch(idx, Math.max(0, Number(e.target.value) || 0))}
                  className="neu-inset h-7 w-full rounded px-2 text-xs text-[var(--text-primary)]"
                />
              </label>
            ))}
          </div>
        </InsetPanel>
      </div>
    </div>
  );
}
