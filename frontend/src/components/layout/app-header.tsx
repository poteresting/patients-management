'use client';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/auth-context';

export function AppHeader() {
  const { user, logout } = useAuth();
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <span className="text-brand text-base font-semibold tracking-tight">
          Patients
        </span>
        <div className="flex items-center gap-3">
          {user && (
            <span className="flex items-center gap-2 text-sm text-muted-foreground">
              <span className="hidden sm:inline">{user.email}</span>
              <Badge variant={user.role === 'admin' ? 'default' : 'secondary'}>
                {user.role}
              </Badge>
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await logout();
              router.replace('/login');
            }}
          >
            Log out
          </Button>
        </div>
      </div>
    </header>
  );
}
