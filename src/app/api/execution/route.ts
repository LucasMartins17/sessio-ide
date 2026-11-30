import { createExecutionHandler, denyExecution } from '@/features/execution/server/execution-handler';

export const runtime = 'nodejs';

const handler = createExecutionHandler(async () => {
  const { vercelProvider } = await import('@/features/execution/server/vercel-provider');
  return vercelProvider();
}, process.env);

export const POST = handler.POST;
export const DELETE = handler.DELETE;
export const GET = () => denyExecution();
export const OPTIONS = () => denyExecution();
