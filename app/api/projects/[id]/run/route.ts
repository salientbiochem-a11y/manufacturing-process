import { NextResponse } from 'next/server';
import { getAdmin } from '@/lib/auth';
import { runStep } from '@/lib/ai/run-step';
import { STEP_ORDER, type StepKey } from '@/lib/ai/steps';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdmin();
  if (!admin) return NextResponse.json({ error: 'Not authorized.' }, { status: 401 });

  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { step?: string };
  const step = body.step as StepKey;
  if (!STEP_ORDER.includes(step)) return NextResponse.json({ error: 'Unknown step.' }, { status: 400 });

  const result = await runStep(admin.supabase, id, step);
  if (!result.ok) return NextResponse.json({ error: result.error ?? 'Step failed.' }, { status: 500 });
  return NextResponse.json(result);
}
