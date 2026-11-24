import { NextRequest, NextResponse } from "next/server";
import { resolveApiAuth } from "@/lib/security/api-auth";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await resolveApiAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status });
  }

  const { id } = await context.params;
  const { error } = await auth.ctx.db
    .from("shares")
    .delete()
    .eq("id", id)
    .eq("owner_id", auth.ctx.userId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ revoked: true });
}
