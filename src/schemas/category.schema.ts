import { z } from 'zod';

export const adminCategorySchema = z.object({
  category: z
    .string()
    .trim()
    .min(1, 'Name is required')
    .max(50, 'Max 50 characters'),
  imageUrl: z
    .string()
    .trim()
    .max(500, 'Max 500 characters')
    .refine(value => value === '' || /^https?:\/\/\S+$/i.test(value), {
      message: 'Enter a valid http(s) URL',
    }),
});
