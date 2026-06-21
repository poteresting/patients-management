'use client';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import type { Patient } from '@/lib/types';
import type { PatientsParams } from '@/lib/patients/api';
import { formatDate } from '@/lib/format';

type SortKey = PatientsParams['sortBy'];

interface Props {
  patients: Patient[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  sortBy: SortKey;
  sortDir: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
  canMutate: boolean;
  onView: (p: Patient) => void;
  onEdit: (p: Patient) => void;
  onDelete: (p: Patient) => void;
}

function SortHeader({
  label,
  field,
  sortBy,
  sortDir,
  onSort,
}: {
  label: string;
  field: SortKey;
  sortBy: SortKey;
  sortDir: 'asc' | 'desc';
  onSort: (key: SortKey) => void;
}) {
  const active = sortBy === field;
  return (
    <button
      type="button"
      onClick={() => onSort(field)}
      className="inline-flex items-center gap-1 font-medium hover:text-foreground"
      aria-label={`Sort by ${label}`}
    >
      {label}
      {active ? (
        sortDir === 'asc' ? (
          <ArrowUp className="h-3.5 w-3.5" />
        ) : (
          <ArrowDown className="h-3.5 w-3.5" />
        )
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
      )}
    </button>
  );
}

export function PatientsTable(props: Props) {
  const {
    patients,
    isLoading,
    isError,
    onRetry,
    sortBy,
    sortDir,
    onSort,
    canMutate,
  } = props;

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <SortHeader
                label="Last name"
                field="lastName"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={onSort}
              />
            </TableHead>
            <TableHead>First name</TableHead>
            <TableHead className="hidden md:table-cell">Email</TableHead>
            <TableHead className="hidden sm:table-cell">
              <SortHeader
                label="DOB"
                field="dob"
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={onSort}
              />
            </TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading &&
            Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={`s-${i}`}>
                {Array.from({ length: 5 }).map((__, j) => (
                  <TableCell key={`s-${i}-${j}`}>
                    <Skeleton className="h-5 w-24" />
                  </TableCell>
                ))}
              </TableRow>
            ))}

          {!isLoading && isError && (
            <TableRow>
              <TableCell colSpan={5} className="py-10 text-center">
                <p role="alert" className="mb-3 text-sm text-destructive">
                  Failed to load patients.
                </p>
                <Button variant="outline" size="sm" onClick={onRetry}>
                  Retry
                </Button>
              </TableCell>
            </TableRow>
          )}

          {!isLoading && !isError && patients.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={5}
                className="py-10 text-center text-sm text-muted-foreground"
              >
                No patients found.
              </TableCell>
            </TableRow>
          )}

          {!isLoading &&
            !isError &&
            patients.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-medium">{p.lastName}</TableCell>
                <TableCell>{p.firstName}</TableCell>
                <TableCell className="hidden md:table-cell">
                  {p.email}
                </TableCell>
                <TableCell className="hidden sm:table-cell">
                  {formatDate(p.dob)}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => props.onView(p)}
                    >
                      View
                    </Button>
                    {canMutate && (
                      <>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => props.onEdit(p)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => props.onDelete(p)}
                        >
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
        </TableBody>
      </Table>
    </div>
  );
}
