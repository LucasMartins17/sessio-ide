import { createExecutionHandler, denyExecution } from '@/features/execution/server/execution-handler';
import { productionDeployment } from '@/features/auth/server/origin';
import { productionHandler } from '@/features/execution/server/production-handler';

export const runtime = 'nodejs';
export const maxDuration = 60;

const handler = createExecutionHandler(async () => {
  const { vercelProvider } = await import('@/features/execution/server/vercel-provider');
  return vercelProvider();
}, process.env);

export const POST = (request: Request) => (productionDeployment(process.env) ? productionHandler : handler).POST(request);
export const DELETE = (request: Request) => (productionDeployment(process.env) ? productionHandler : handler).DELETE(request);
export const GET = () => denyExecution();
export const OPTIONS = () => denyExecution();
