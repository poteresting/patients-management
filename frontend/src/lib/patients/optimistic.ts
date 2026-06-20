import type { Paginated, Patient } from '@/lib/types';

export function upsertInPage(
  page: Paginated<Patient>,
  patient: Patient,
): Paginated<Patient> {
  const exists = page.data.some((p) => p.id === patient.id);
  if (exists) {
    return {
      ...page,
      data: page.data.map((p) => (p.id === patient.id ? patient : p)),
    };
  }
  return { ...page, data: [patient, ...page.data], total: page.total + 1 };
}

export function removeFromPage(
  page: Paginated<Patient>,
  id: string,
): Paginated<Patient> {
  if (!page.data.some((p) => p.id === id)) return page;
  return {
    ...page,
    data: page.data.filter((p) => p.id !== id),
    total: Math.max(0, page.total - 1),
  };
}

export function replaceId(
  page: Paginated<Patient>,
  tempId: string,
  real: Patient,
): Paginated<Patient> {
  return {
    ...page,
    data: page.data.map((p) => (p.id === tempId ? real : p)),
  };
}
