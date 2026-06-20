import { z } from 'zod';

export const patientSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required'),
  lastName: z.string().trim().min(1, 'Last name is required'),
  email: z.string().trim().email('Enter a valid email'),
  phoneNumber: z.string().trim().min(3, 'Enter a valid phone number'),
  dob: z
    .string()
    .min(1, 'Date of birth is required')
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date'),
});

export type PatientFormValues = z.infer<typeof patientSchema>;
