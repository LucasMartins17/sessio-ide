import type { Metadata } from 'next';
import { WorkspaceOnboarding } from '@/features/workspace/workspace-onboarding';
import '../workspace.css';
import '../workspace-tools.css';

export const metadata: Metadata = {
  title: 'Create a workspace',
  robots: { index: false, follow: true },
};

export default function NewWorkspacePage() {
  return <WorkspaceOnboarding />;
}
