import { z } from 'zod';

export const emailSchema = z
  .string()
  .min(1, 'Email is required')
  .email('Invalid email address');

export const passwordSchema = z
  .string()
  .min(1, 'Password is required')
  .min(8, 'Min 8 characters')
  .max(64, 'Max 64 characters')
  .refine(val => /^[\x20-\x7E]+$/.test(val), {
    message: 'Only Latin characters are allowed',
  })
  .refine(val => /[a-z]/.test(val), {
    message: 'There must be at least one lowercase letter',
  })
  .refine(val => /[A-Z]/.test(val), {
    message: 'There must be at least one uppercase letter',
  })
  .refine(val => /\d/.test(val), {
    message: 'There must be at least one number',
  })
  .refine(val => /[\W_]/.test(val), {
    message:
      'There must be at least one special character (e.g. !, @, #, $, %)',
  });

// A person's name in any script (e.g. "Ірина", "Anna-Marie O'Neil",
// "Мар'яна"): letters with spaces, hyphens, apostrophes or dots in between.
export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Min 2 characters')
  .max(40, 'Max 40 characters')
  .regex(
    /^\p{L}[\p{L}\p{M}]*(?:[ '’ʼ.-]+[\p{L}\p{M}]+)*\.?$/u,
    'Use letters, spaces, hyphens or apostrophes'
  );

export const phoneNumberSchema = z
  .string()
  .min(1, 'Phone number is required')
  .regex(/^\+[1-9]\d{7,14}$/, 'Invalid phone number format');

export const termsSchema = z.boolean().refine(val => val === true, {
  message: 'You must accept the Terms and Conditions',
});
