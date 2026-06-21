import { apiFetch } from '@/lib/api-client';
import type { Paginated, Patient } from '@/lib/types';
import type { PatientFormValues } from '@/lib/schemas/patient';

export interface PatientsParams {
  page: number;
  limit: number;
  search: string;
  sortBy: 'firstName' | 'lastName' | 'dob' | 'createdAt';
  sortDir: 'asc' | 'desc';
}

function toQuery(params: PatientsParams): string {
  const q = new URLSearchParams();
  q.set('page', String(params.page));
  q.set('limit', String(params.limit));
  q.set('sortBy', params.sortBy);
  q.set('sortDir', params.sortDir);
  if (params.search.trim()) q.set('search', params.search.trim());
  return q.toString();
}

export function fetchPatients(
  params: PatientsParams,
): Promise<Paginated<Patient>> {
  return apiFetch<Paginated<Patient>>(`/patients?${toQuery(params)}`);
}

export function fetchPatient(id: string): Promise<Patient> {
  return apiFetch<Patient>(`/patients/${id}`);
}

export function createPatient(body: PatientFormValues): Promise<Patient> {
  return apiFetch<Patient>('/patients', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updatePatient(
  id: string,
  body: PatientFormValues,
): Promise<Patient> {
  return apiFetch<Patient>(`/patients/${id}`, {
    method: 'PUT',
    body: JSON.stringify(body),
  });
}

export function deletePatient(id: string): Promise<{ ok: true }> {
  return apiFetch<{ ok: true }>(`/patients/${id}`, { method: 'DELETE' });
}
