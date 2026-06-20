'use client';
import { useCallback, useState } from 'react';
import { Button } from '@/components/ui/button';
import { PatientsTable } from '@/components/patients/patients-table';
import { PatientsToolbar } from '@/components/patients/patients-toolbar';
import { useAuth } from '@/lib/auth/auth-context';
import { usePatients } from '@/lib/patients/hooks';
import type { PatientsParams } from '@/lib/patients/api';

const PAGE_SIZE = 10;

export default function PatientsPage() {
  const { user } = useAuth();
  const canMutate = user?.role === 'admin';
  const [params, setParams] = useState<PatientsParams>({
    page: 1,
    limit: PAGE_SIZE,
    search: '',
    sortBy: 'lastName',
    sortDir: 'asc',
  });

  const { data, isLoading, isError, refetch, isFetching } = usePatients(params);
  const total = data?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / params.limit));

  const rows = data?.data ?? [];

  const handleSearchChange = useCallback((search: string) => setParams((p) => ({ ...p, page: 1, search })), []);

  function onSort(key: PatientsParams['sortBy']) {
    setParams((p) => ({
      ...p,
      page: 1,
      sortBy: key,
      sortDir: p.sortBy === key && p.sortDir === 'asc' ? 'desc' : 'asc',
    }));
  }

  return (
    <section>
      <div className="mb-4 flex items-baseline justify-between">
        <h1 className="text-xl font-semibold tracking-tight">Patients</h1>
        {isFetching && <span className="text-xs text-muted-foreground">Updating…</span>}
      </div>

      <PatientsToolbar
        search={params.search}
        onSearchChange={handleSearchChange}
        canCreate={canMutate}
        onCreate={() => {}}
      />

      <PatientsTable
        patients={rows}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => refetch()}
        sortBy={params.sortBy}
        sortDir={params.sortDir}
        onSort={onSort}
        canMutate={canMutate}
        onView={() => {}}
        onEdit={() => {}}
        onDelete={() => {}}
      />

      <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>{total} patient(s)</span>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={params.page <= 1}
            onClick={() => setParams((p) => ({ ...p, page: p.page - 1 }))}
          >
            Previous
          </Button>
          <span>
            Page {params.page} of {pageCount}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={params.page >= pageCount}
            onClick={() => setParams((p) => ({ ...p, page: p.page + 1 }))}
          >
            Next
          </Button>
        </div>
      </div>
    </section>
  );
}
