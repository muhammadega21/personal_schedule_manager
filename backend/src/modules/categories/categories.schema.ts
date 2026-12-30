import { z } from "zod";

export const uuidParamSchema = z.object({
  id: z.string().uuid("ID tidak valid.")
});

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi.")
    .max(80, "Nama kategori maksimal 80 karakter."),
  color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Warna harus berupa kode hex (contoh: #3E776B).")
    .default("#68746F")
});

export const updateCategorySchema = createCategorySchema
  .partial()
  .refine((data) => data.name !== undefined || data.color !== undefined, {
    message: "Minimal satu field harus diubah."
  });

