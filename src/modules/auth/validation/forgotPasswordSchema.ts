import { z } from 'zod';
import { validateEmail } from '../../../utils/emailValidation';

export const forgotPasswordSchema = z.object({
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
});

export type ForgotPasswordSchemaType =
  z.infer<typeof forgotPasswordSchema>;