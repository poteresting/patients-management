'use client';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { patientSchema, type PatientFormValues } from '@/lib/schemas/patient';

interface Props {
  defaultValues?: Partial<PatientFormValues>;
  submitting: boolean;
  submitLabel: string;
  onSubmit: (values: PatientFormValues) => void;
  onCancel: () => void;
}

const FIELDS: { name: keyof PatientFormValues; label: string; type: string }[] =
  [
    { name: 'firstName', label: 'First name', type: 'text' },
    { name: 'lastName', label: 'Last name', type: 'text' },
    { name: 'email', label: 'Email', type: 'email' },
    { name: 'phoneNumber', label: 'Phone number', type: 'tel' },
    { name: 'dob', label: 'Date of birth', type: 'date' },
  ];

export function PatientForm({
  defaultValues,
  submitting,
  submitLabel,
  onSubmit,
  onCancel,
}: Props) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PatientFormValues>({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phoneNumber: '',
      dob: '',
      ...defaultValues,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {FIELDS.map((f) => {
        const errorMsg = errors[f.name]?.message;
        const errorId = `${f.name}-error`;
        return (
          <div key={f.name} className="space-y-1.5">
            <Label htmlFor={f.name}>{f.label}</Label>
            <Input
              id={f.name}
              type={f.type}
              aria-invalid={!!errorMsg}
              aria-describedby={errorMsg ? errorId : undefined}
              {...register(f.name)}
            />
            {errorMsg && (
              <p id={errorId} className="text-sm text-destructive">
                {errorMsg}
              </p>
            )}
          </div>
        );
      })}
      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
