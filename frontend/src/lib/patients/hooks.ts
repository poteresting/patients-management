import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { createPatient, deletePatient, fetchPatient, fetchPatients, updatePatient, type PatientsParams } from './api';
import { removeFromPage, upsertInPage } from './optimistic';
import type { Paginated, Patient } from '@/lib/types';
import type { PatientFormValues } from '@/lib/schemas/patient';

export function patientsKey(params: PatientsParams) {
  return ['patients', params] as const;
}

export function usePatients(params: PatientsParams) {
  return useQuery({
    queryKey: patientsKey(params),
    queryFn: () => fetchPatients(params),
    placeholderData: keepPreviousData,
  });
}

export function usePatient(id: string | null) {
  return useQuery({
    queryKey: ['patient', id],
    queryFn: () => fetchPatient(id as string),
    enabled: !!id,
  });
}

export function useCreatePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (values: PatientFormValues) => createPatient(values),
    onMutate: async (values) => {
      await qc.cancelQueries({ queryKey: ['patients'] });
      const snapshots = qc.getQueriesData<Paginated<Patient>>({ queryKey: ['patients'] });
      const tempId = `temp-${crypto.randomUUID()}`;
      const optimistic: Patient = {
        id: tempId,
        ...values,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      qc.setQueriesData<Paginated<Patient>>({ queryKey: ['patients'] }, (old) =>
        old ? upsertInPage(old, optimistic) : old,
      );
      return { snapshots };
    },
    onError: (_err, _values, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error('Could not create patient. Changes were reverted.');
    },
    onSuccess: () => toast.success('Patient created.'),
    onSettled: () => qc.invalidateQueries({ queryKey: ['patients'] }),
  });
}

export function useDeletePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deletePatient(id),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['patients'] });
      const snapshots = qc.getQueriesData<Paginated<Patient>>({ queryKey: ['patients'] });
      qc.setQueriesData<Paginated<Patient>>({ queryKey: ['patients'] }, (old) =>
        old ? removeFromPage(old, id) : old,
      );
      return { snapshots };
    },
    onError: (_e, _id, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error('Could not delete patient. Changes were reverted.');
    },
    onSuccess: () => toast.success('Patient deleted.'),
    onSettled: () => qc.invalidateQueries({ queryKey: ['patients'] }),
  });
}

export function useUpdatePatient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: string; values: PatientFormValues }) =>
      updatePatient(vars.id, vars.values),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: ['patients'] });
      const snapshots = qc.getQueriesData<Paginated<Patient>>({ queryKey: ['patients'] });
      qc.setQueriesData<Paginated<Patient>>({ queryKey: ['patients'] }, (old) => {
        if (!old) return old;
        const existing = old.data.find((p) => p.id === vars.id);
        if (!existing) return old;
        return upsertInPage(old, { ...existing, ...vars.values });
      });
      return { snapshots };
    },
    onError: (_e, _v, ctx) => {
      ctx?.snapshots.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error('Could not update patient. Changes were reverted.');
    },
    onSuccess: () => toast.success('Patient updated.'),
    onSettled: () => qc.invalidateQueries({ queryKey: ['patients'] }),
  });
}
