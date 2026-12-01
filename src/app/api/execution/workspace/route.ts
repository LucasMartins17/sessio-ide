import { productionHandler } from '@/features/execution/server/production-handler';

export const runtime = 'nodejs';
export const POST = productionHandler.openWorkspace;
export const DELETE = productionHandler.closeWorkspace;
