import type { Metadata } from 'next';
import { Workspace } from '@/features/workspace/workspace';
import './workspace.css';
import './workspace-tools.css';

export const metadata: Metadata = {
  title: 'Workspace',
  description: 'Edit code in a temporary Sessio IDE workspace.',
  robots: { index: false, follow: true },
};

export default function WorkspacePage() {
  return <Workspace />;
}
