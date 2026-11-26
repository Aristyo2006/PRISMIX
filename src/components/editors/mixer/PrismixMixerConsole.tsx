"use client";

import React, { useState } from "react";
import { InsetPanel } from "@/components/ui/NeumorphicSurface";
import { ChannelFaderStrip } from "./ChannelFaderStrip";
import { DcaGroupsPanel, RoutingMatrixPanel } from "./RoutingAndDcaPanel";
import { StripInspector } from "./StripInspector";
import type {
  DcaGroupState,
  PrismixSceneConfigData,
  PrismixStrip,
  RoutingMatrixState,
} from "./types";

interface PrismixMixerConsoleProps {
  config: PrismixSceneConfigData;
  onUpdateConfig: (next: PrismixSceneConfigData) => void;
}

type ConsoleBank = "channels" | "aux" | "master" | "dca" | "routing";

export function PrismixMixerConsole({ config, onUpdateConfig }: PrismixMixerConsoleProps) {
  const [bank, setBank] = useState<ConsoleBank>("channels");
  const [selectedChannelIdx, setSelectedChannelIdx] = useState(0);
  const [selectedAuxIdx, setSelectedAuxIdx] = useState(0);

  const channels = config.channels ?? [];
  const auxBuses = config.aux_buses ?? [];
  const dcaGroups = config.dca_groups ?? [];
  const master = config.master;

  const updateChannel = (idx: number, patch: Partial<PrismixStrip>) => {
    const nextChannels = channels.map((ch, i) => (i === idx ? { ...ch, ...patch } : ch));
    onUpdateConfig({ ...config, channels: nextChannels });
  };

  const updateAux = (idx: number, patch: Partial<PrismixStrip>) => {
    const nextAux = auxBuses.map((aux, i) => (i === idx ? { ...aux, ...patch } : aux));
    onUpdateConfig({ ...config, aux_buses: nextAux });
  };

  const updateMaster = (patch: Partial<PrismixStrip>) => {
    if (!master) return;
    onUpdateConfig({ ...config, master: { ...master, ...patch } });
  };

  const updateDca = (idx: number, patch: Partial<DcaGroupState>) => {
    const nextDca = dcaGroups.map((d, i) => (i === idx ? { ...d, ...patch } : d));
    onUpdateConfig({ ...config, dca_groups: nextDca });
  };

  const updateRouting = (nextRouting: RoutingMatrixState) => {
    onUpdateConfig({ ...config, routing_matrix: nextRouting });
  };

  const safeChIdx = Math.min(selectedChannelIdx, Math.max(0, channels.length - 1));
  const safeAuxIdx = Math.min(selectedAuxIdx, Math.max(0, auxBuses.length - 1));

  return (
    <div className="space-y-4">
      {/* Console Bank Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <InsetPanel padding="none" className="inline-flex flex-wrap rounded-md p-1 text-xs">
          {(
            [
              ["channels", `Channels (${channels.length})`],
              ["aux", `Aux Buses (${auxBuses.length})`],
              ["master", "Master LR"],
              ["dca", `DCA Groups (${dcaGroups.length})`],
              ["routing", "Routing Matrix"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBank(key)}
              className={`rounded px-3 py-1 font-medium transition-colors ${
                bank === key
                  ? "neu-control text-[var(--accent-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </InsetPanel>

        <span className="font-mono text-[11px] text-[var(--text-muted)]">
          Click any strip to edit Preamp, PEQ, 31-Band GEQ, Dynamics, Sends & FX
        </span>
      </div>

      {/* CHANNELS BANK */}
      {bank === "channels" ? (
        <div className="space-y-4">
          <InsetPanel padding="sm" className="overflow-x-auto bg-[#060606]">
            <div className="flex items-stretch gap-2 pb-1">
              {channels.map((ch, idx) => (
                <ChannelFaderStrip
                  key={ch.id}
                  strip={ch}
                  badgeLabel={`CH ${String(ch.id).padStart(2, "0")}`}
                  selected={idx === safeChIdx}
                  accentColor="gold"
                  onSelect={() => setSelectedChannelIdx(idx)}
                  onChange={(patch) => updateChannel(idx, patch)}
                />
              ))}
              {master ? (
                <div className="ml-2 border-l border-[var(--border-strong)] pl-3">
                  <ChannelFaderStrip
                    strip={master}
                    badgeLabel="MAIN LR"
                    selected={false}
                    accentColor="green"
                    onSelect={() => setBank("master")}
                    onChange={updateMaster}
                  />
                </div>
              ) : null}
            </div>
          </InsetPanel>

          {channels[safeChIdx] ? (
            <StripInspector
              strip={channels[safeChIdx]}
              stripTitle={`CH ${String(channels[safeChIdx].id).padStart(2, "0")}`}
              onChange={(patch) => updateChannel(safeChIdx, patch)}
            />
          ) : null}
        </div>
      ) : null}

      {/* AUX BUSES BANK */}
      {bank === "aux" ? (
        <div className="space-y-4">
          {auxBuses.length === 0 ? (
            <InsetPanel padding="md">
              <p className="text-xs text-[var(--text-muted)]">No Aux Buses present in this scene.</p>
            </InsetPanel>
          ) : (
            <>
              <InsetPanel padding="sm" className="overflow-x-auto bg-[#060606]">
                <div className="flex items-stretch gap-2 pb-1">
                  {auxBuses.map((aux, idx) => (
                    <ChannelFaderStrip
                      key={aux.id}
                      strip={aux}
                      badgeLabel={`AUX ${idx + 1}`}
                      selected={idx === safeAuxIdx}
                      accentColor="cyan"
                      onSelect={() => setSelectedAuxIdx(idx)}
                      onChange={(patch) => updateAux(idx, patch)}
                    />
                  ))}
                </div>
              </InsetPanel>

              {auxBuses[safeAuxIdx] ? (
                <StripInspector
                  strip={auxBuses[safeAuxIdx]}
                  stripTitle={`AUX ${safeAuxIdx + 1}`}
                  onChange={(patch) => updateAux(safeAuxIdx, patch)}
                />
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {/* MASTER LR BANK */}
      {bank === "master" ? (
        master ? (
          <div className="space-y-4">
            <InsetPanel padding="sm" className="overflow-x-auto bg-[#060606]">
              <div className="flex items-stretch gap-2 pb-1">
                <ChannelFaderStrip
                  strip={master}
                  badgeLabel="MAIN LR"
                  selected
                  accentColor="green"
                  onSelect={() => {}}
                  onChange={updateMaster}
                />
              </div>
            </InsetPanel>
            <StripInspector
              strip={master}
              stripTitle="MASTER LR"
              isMaster
              onChange={updateMaster}
            />
          </div>
        ) : (
          <InsetPanel padding="md">
            <p className="text-xs text-[var(--text-muted)]">No Master strip present in this scene.</p>
          </InsetPanel>
        )
      ) : null}

      {/* DCA GROUPS BANK */}
      {bank === "dca" ? (
        <DcaGroupsPanel dcaGroups={dcaGroups} channels={channels} onChangeDca={updateDca} />
      ) : null}

      {/* ROUTING MATRIX BANK */}
      {bank === "routing" ? (
        <RoutingMatrixPanel
          routing={config.routing_matrix ?? {}}
          channels={channels}
          onChangeRouting={updateRouting}
        />
      ) : null}
    </div>
  );
}
