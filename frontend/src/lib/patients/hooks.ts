import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchPatient, fetchPatients, type PatientsParams } from './api';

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
