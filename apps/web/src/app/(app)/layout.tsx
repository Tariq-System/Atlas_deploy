import { Shell } from '@/components/Shell';
import { AttentionProvider } from '@/lib/attention';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AttentionProvider>
      <Shell>{children}</Shell>
    </AttentionProvider>
  );
}
