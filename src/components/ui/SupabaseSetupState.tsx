import React from "react";
import { AlertTriangle, Database, KeyRound, Terminal } from "lucide-react";
import { InsetPanel, RaisedPanel } from "@/components/ui/NeumorphicSurface";

export function SupabaseSetupState() {
  return (
    <RaisedPanel padding="lg" className="mx-auto max-w-2xl border-[var(--status-amber)]/40">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[var(--status-amber)]/30 bg-[var(--status-amber-bg)] text-[var(--status-amber)]">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">
            Supabase Backend Not Configured
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
            PRISMIX Cloud Recall does not fabricate accounts or simulate backend persistence when
            Supabase credentials are missing. Configure your Supabase project environment variables
            and apply the SQL migrations to enable authentication, RLS-isolated library storage,
            and device pairing.
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-3 text-xs">
        <InsetPanel padding="sm">
          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
            <KeyRound className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>1. Create .env.local from .env.example</span>
          </div>
          <pre className="mt-2 overflow-x-auto rounded bg-[var(--background)] p-2.5 font-mono text-[11px] text-[var(--text-secondary)]">
{`NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<server-only-service-role-key>
NEXT_PUBLIC_APP_URL=http://localhost:3000`}
          </pre>
        </InsetPanel>

        <InsetPanel padding="sm">
          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
            <Database className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>2. Apply PostgreSQL &amp; Storage Migrations</span>
          </div>
          <p className="mt-1 text-[var(--text-secondary)]">
            Run{" "}
            <code className="font-mono text-[var(--text-primary)]">
              supabase/migrations/0001_initial_schema.sql
            </code>{" "}
            and{" "}
            <code className="font-mono text-[var(--text-primary)]">
              supabase/migrations/0002_rls_and_storage.sql
            </code>{" "}
            against your Supabase database.
          </p>
        </InsetPanel>

        <InsetPanel padding="sm">
          <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
            <Terminal className="h-3.5 w-3.5 text-[var(--accent-primary)]" />
            <span>3. Restart the Server</span>
          </div>
          <p className="mt-1 text-[var(--text-secondary)]">
            Restart <code className="font-mono text-[var(--text-primary)]">npm run dev</code> or
            redeploy after saving{" "}
            <code className="font-mono text-[var(--text-primary)]">.env.local</code>.
          </p>
        </InsetPanel>
      </div>
    </RaisedPanel>
  );
}
