import React from "react";
import { AppShell } from "@/components/layout/AppShell";
import { RaisedPanel } from "@/components/ui/NeumorphicSurface";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`neu-skeleton rounded-md ${className}`} />;
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <RaisedPanel padding="none" className="overflow-hidden" aria-busy="true" aria-label="Loading">
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
        <SkeletonBlock className="h-3 w-28" />
        <SkeletonBlock className="h-3 w-20" />
        <SkeletonBlock className="hidden h-3 w-16 sm:block" />
        <SkeletonBlock className="h-3 w-14" />
      </div>
      <div className="divide-y divide-[var(--border-subtle)]">
        {Array.from({ length: rows }, (_, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4 px-4 py-3.5">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <SkeletonBlock className="h-4 w-4 shrink-0 rounded" />
              <SkeletonBlock className="h-3.5 w-40 max-w-[55%]" />
            </div>
            <SkeletonBlock className="h-3.5 w-16 shrink-0" />
            <SkeletonBlock className="hidden h-3.5 w-14 shrink-0 sm:block" />
            <SkeletonBlock className="h-7 w-16 shrink-0 rounded-md" />
          </div>
        ))}
      </div>
    </RaisedPanel>
  );
}

export function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: count }, (_, idx) => (
        <RaisedPanel key={idx} padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <SkeletonBlock className="h-8 w-8 rounded-md" />
              <SkeletonBlock className="h-4 w-28" />
            </div>
            <SkeletonBlock className="h-5 w-12 rounded" />
          </div>
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-3 w-2/3" />
        </RaisedPanel>
      ))}
    </div>
  );
}

export function DashboardLoadingSkeleton({
  variant = "grid",
}: {
  variant?: "home" | "grid" | "table";
}) {
  return (
    <AppShell userEmail={null} supabaseConfigured={true} isLoadingShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="space-y-2">
            <SkeletonBlock className="h-5 w-36" />
            <SkeletonBlock className="h-3.5 w-72 max-w-full" />
          </div>
          <div className="flex items-center gap-2">
            <SkeletonBlock className="h-8 w-28" />
            <SkeletonBlock className="h-8 w-28" />
          </div>
        </div>

        {variant === "home" ? (
          <>
            <div className="grid gap-5 md:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <RaisedPanel key={i} padding="md" className="space-y-3">
                  <SkeletonBlock className="h-3.5 w-32" />
                  <SkeletonBlock className="h-3 w-full" />
                  <SkeletonBlock className="h-3 w-4/5" />
                  <SkeletonBlock className="h-3 w-3/5" />
                </RaisedPanel>
              ))}
            </div>
            <div className="grid gap-5 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <TableSkeleton rows={4} />
              </div>
              <RaisedPanel padding="md" className="space-y-3">
                <SkeletonBlock className="h-3.5 w-32" />
                <SkeletonBlock className="h-16 w-full" />
                <SkeletonBlock className="h-3 w-2/3" />
              </RaisedPanel>
            </div>
          </>
        ) : variant === "table" ? (
          <TableSkeleton rows={5} />
        ) : (
          <CardGridSkeleton count={6} />
        )}
      </div>
    </AppShell>
  );
}
