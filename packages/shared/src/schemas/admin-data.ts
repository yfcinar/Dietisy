import { z } from "zod";

// Yönetici "Veri Merkezi": veri kümelerini toplu görüntüleme ve CSV'ye aktarma (salt okunur).
export const AdminDatasetKeySchema = z.enum([
  "users",
  "dietitians",
  "clients",
  "foods",
  "recipes",
  "packages",
  "orders",
  "appointments",
  "articles",
]);
export type AdminDatasetKey = z.infer<typeof AdminDatasetKeySchema>;

export const AdminDataColumnSchema = z.object({
  key: z.string(),
  label: z.string(),
  sortable: z.boolean(),
});
export type AdminDataColumn = z.infer<typeof AdminDataColumnSchema>;

export const AdminDatasetInfoSchema = z.object({
  key: AdminDatasetKeySchema,
  label: z.string(),
  description: z.string(),
  columns: z.array(AdminDataColumnSchema),
});
export type AdminDatasetInfo = z.infer<typeof AdminDatasetInfoSchema>;

export const AdminDataCellSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export type AdminDataCell = z.infer<typeof AdminDataCellSchema>;

export const AdminDataListInputSchema = z.object({
  dataset: AdminDatasetKeySchema,
  query: z.string().trim().max(100).optional(),
  sortKey: z.string().max(40).optional(),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type AdminDataListInput = z.infer<typeof AdminDataListInputSchema>;

export const AdminDataPageSchema = z.object({
  dataset: AdminDatasetKeySchema,
  columns: z.array(AdminDataColumnSchema),
  rows: z.array(z.record(z.string(), AdminDataCellSchema)),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});
export type AdminDataPage = z.infer<typeof AdminDataPageSchema>;

export const AdminDataExportInputSchema = AdminDataListInputSchema.pick({
  dataset: true,
  query: true,
  sortKey: true,
  sortDir: true,
});
export type AdminDataExportInput = z.infer<typeof AdminDataExportInputSchema>;

export const AdminDataExportResultSchema = z.object({
  filename: z.string(),
  csv: z.string(),
  rowCount: z.number().int(),
  truncated: z.boolean(),
});
export type AdminDataExportResult = z.infer<typeof AdminDataExportResultSchema>;

// Tek seferde dışa aktarılabilecek en fazla satır (tarayıcıyı ve sunucuyu korur).
export const ADMIN_DATA_EXPORT_MAX_ROWS = 20000;
