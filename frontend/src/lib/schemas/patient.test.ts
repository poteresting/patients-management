import { describe, expect, it } from 'vitest';
import { patientSchema } from './patient';

const valid = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  phoneNumber: '+1-555-0100',
  dob: '1990-01-01',
};

describe('patientSchema', () => {
  it('accepts a valid patient', () => {
    expect(patientSchema.safeParse(valid).success).toBe(true);
  });
  it('rejects an empty first name', () => {
    expect(patientSchema.safeParse({ ...valid, firstName: '' }).success).toBe(
      false,
    );
  });
  it('rejects a malformed email', () => {
    expect(patientSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(
      false,
    );
  });
  it('rejects an unparseable dob', () => {
    expect(
      patientSchema.safeParse({ ...valid, dob: 'not-a-date' }).success,
    ).toBe(false);
  });
});
