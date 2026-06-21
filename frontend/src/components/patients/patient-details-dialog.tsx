'use client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Patient } from '@/lib/types';
import { formatDate } from '@/lib/format';

interface Props {
  patient: Patient | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ROWS: {
  label: string;
  key: keyof Patient;
  format?: (v: string) => string;
}[] = [
  { label: 'First name', key: 'firstName' },
  { label: 'Last name', key: 'lastName' },
  { label: 'Email', key: 'email' },
  { label: 'Phone', key: 'phoneNumber' },
  { label: 'Date of birth', key: 'dob', format: (v) => formatDate(v) },
];

export function PatientDetailsDialog({ patient, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {patient ? `${patient.firstName} ${patient.lastName}` : 'Patient'}
          </DialogTitle>
        </DialogHeader>
        {patient && (
          <dl className="divide-y text-sm">
            {ROWS.map((r) => (
              <div key={r.key} className="flex justify-between py-2">
                <dt className="text-muted-foreground">{r.label}</dt>
                <dd className="font-medium">
                  {r.format ? r.format(patient[r.key]) : patient[r.key]}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </DialogContent>
    </Dialog>
  );
}
