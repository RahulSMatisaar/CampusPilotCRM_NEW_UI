import { z } from 'zod';
import { validateEmail } from '../../../utils/emailValidation';

export const loginSchema = z.object({
  email: z
    .string()
    .min(1, 'Email is required')
    .superRefine((value, ctx) => {
      const err = validateEmail(value);
      if (err) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: err,
        });
      }
    }),
  password: z.string().min(1, 'Password is required'),
});

export type LoginSchemaType = z.infer<typeof loginSchema>;