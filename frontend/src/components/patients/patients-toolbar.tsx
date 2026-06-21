'use client';
import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Props {
  search: string;
  onSearchChange: (value: string) => void;
  canCreate: boolean;
  onCreate: () => void;
}

export function PatientsToolbar({
  search,
  onSearchChange,
  canCreate,
  onCreate,
}: Props) {
  const [local, setLocal] = useState(search);
  useEffect(() => {
    const t = setTimeout(() => onSearchChange(local), 300);
    return () => clearTimeout(t);
  }, [local, onSearchChange]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
      <Input
        placeholder="Search by name or email…"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        className="max-w-xs"
        aria-label="Search patients"
      />
      {canCreate && (
        <Button onClick={onCreate}>
          <Plus className="mr-1 h-4 w-4" /> New patient
        </Button>
      )}
    </div>
  );
}
