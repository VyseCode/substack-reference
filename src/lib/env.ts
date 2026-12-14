import { z } from "zod";

const envSchema = z.object({
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/substack_ref"),
  JWT_SECRET: z.string().min(16).default("dev-only-secret-change-me-before-deploying-32chars"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4004),
});

export const env = envSchema.parse(process.env);
