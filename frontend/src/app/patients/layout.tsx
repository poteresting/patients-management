import { AppHeader } from '@/components/layout/app-header';
import { RequireAuth } from '@/components/auth/require-auth';

export default function PatientsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RequireAuth>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
    </RequireAuth>
  );
}
