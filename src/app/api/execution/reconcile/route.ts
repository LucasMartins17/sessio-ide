import { createHash, timingSafeEqual } from 'node:crypto';
import { privateJson, productionDeployment } from '@/features/auth/server/origin';
import { databaseAdmission } from '@/features/execution/server/admission';
import { isExecutionId } from '@/features/execution/server/validate-request';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = request.headers.get('authorization');
  const hash = (value: string) => createHash('sha256').update(value).digest();
  if (!productionDeployment(process.env) || !secret || secret.length < 32 || !supplied ||
    !timingSafeEqual(hash(supplied), hash(`Bearer ${secret}`))) return privateJson({}, 404);
  try {
    const db = databaseAdmission();
    const jobs = (await db.reconcile()).filter(isExecutionId);
    if (!jobs.length) return privateJson({ checked: 0, cleaned: 0 });
    const { reconcileVercelSandbox } = await import('@/features/execution/server/vercel-provider');
    let cleaned = 0;
    const deadline = Date.now() + 40_000;
    for (let index = 0; index < jobs.length && Date.now() < deadline; index += 4) {
      const batch = await Promise.allSettled(jobs.slice(index, index + 4).map(async (job) => {
        if (!await reconcileVercelSandbox(job)) return false;
        await db.confirm(job);
        return true;
      }));
      cleaned += batch.filter((result) => result.status === 'fulfilled' && result.value).length;
    }
    return privateJson({ checked: jobs.length, cleaned }, cleaned === jobs.length ? 200 : 503);
  } catch { return privateJson({ error: 'Execution reconciliation unavailable.' }, 503); }
}
