import { describe, expect, it } from 'vitest';
import { removeFromPage, replaceId, upsertInPage } from './optimistic';
import type { Paginated, Patient } from '@/lib/types';

const mk = (id: string, last = 'X'): Patient => ({
  id,
  firstName: 'F',
  lastName: last,
  email: `${id}@e.com`,
  phoneNumber: '123',
  dob: '1990-01-01',
  createdAt: '',
  updatedAt: '',
});
const page: Paginated<Patient> = { data: [mk('1'), mk('2')], page: 1, limit: 10, total: 2 };

describe('optimistic reducers', () => {
  it('upsert prepends a new patient and bumps total', () => {
    const r = upsertInPage(page, mk('3'));
    expect(r.data[0]!.id).toBe('3');
    expect(r.total).toBe(3);
  });
  it('upsert replaces an existing patient without bumping total', () => {
    const r = upsertInPage(page, mk('2', 'Updated'));
    expect(r.total).toBe(2);
    expect(r.data.find((p) => p.id === '2')?.lastName).toBe('Updated');
  });
  it('remove deletes by id and decrements total', () => {
    const r = removeFromPage(page, '1');
    expect(r.data.map((p) => p.id)).toEqual(['2']);
    expect(r.total).toBe(1);
  });
  it('replaceId swaps a temp id for the real record', () => {
    const withTemp = upsertInPage(page, mk('temp-1'));
    const r = replaceId(withTemp, 'temp-1', mk('99'));
    expect(r.data.find((p) => p.id === 'temp-1')).toBeUndefined();
    expect(r.data[0]!.id).toBe('99');
    expect(r.total).toBe(3);
  });
});
