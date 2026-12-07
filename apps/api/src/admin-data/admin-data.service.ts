import { Injectable } from "@nestjs/common";
import {
  ADMIN_DATA_EXPORT_MAX_ROWS,
  type AdminDataExportInput,
  type AdminDataExportResult,
  type AdminDataListInput,
  type AdminDataPage,
  type AdminDatasetInfo,
} from "@dietisy/shared";
import { PrismaService } from "../prisma/prisma.service";
import { DATASETS, getDataset } from "./admin-data.datasets";

// Excel/Sheets'te formül olarak çalışabilecek hücre başlangıçlarını etkisiz kılar (CSV enjeksiyonu).
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = typeof value === "boolean" ? (value ? "Evet" : "Hayır") : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

@Injectable()
export class AdminDataService {
  constructor(private readonly prisma: PrismaService) {}

  listDatasets(): AdminDatasetInfo[] {
    return DATASETS.map((d) => ({
      key: d.key,
      label: d.label,
      description: d.description,
      columns: d.columns.map((c) => ({ key: c.key, label: c.label, sortable: c.sortable ?? false })),
    }));
  }

  async list(adminUserId: string, input: AdminDataListInput): Promise<AdminDataPage> {
    const dataset = getDataset(input.dataset);
    const { rows, total } = await dataset.load(this.prisma, {
      query: input.query || undefined,
      sortKey: input.sortKey,
      sortDir: input.sortDir,
      skip: (input.page - 1) * input.pageSize,
      take: input.pageSize,
    });
    // Kişisel veri içeren kümelerin ilk sayfa görüntülemesi denetim kaydına yazılır (sayfa çevirmeleri değil).
    if (dataset.sensitive && input.page === 1) {
      await this.audit(adminUserId, "DATA_VIEW", dataset.key, { query: input.query ?? null }, total);
    }
    return {
      dataset: dataset.key,
      columns: dataset.columns.map((c) => ({ key: c.key, label: c.label, sortable: c.sortable ?? false })),
      rows,
      total,
      page: input.page,
      pageSize: input.pageSize,
    };
  }

  async exportCsv(adminUserId: string, input: AdminDataExportInput): Promise<AdminDataExportResult> {
    const dataset = getDataset(input.dataset);
    const { rows, total } = await dataset.load(this.prisma, {
      query: input.query || undefined,
      sortKey: input.sortKey,
      sortDir: input.sortDir,
      skip: 0,
      take: ADMIN_DATA_EXPORT_MAX_ROWS,
    });
    const header = dataset.columns.map((c) => csvCell(c.label)).join(";");
    const lines = rows.map((row) => dataset.columns.map((c) => csvCell(row[c.key])).join(";"));
    // UTF-8 BOM + noktalı virgül: Türkçe Excel'de doğrudan doğru açılır.
    const csv = `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
    await this.audit(adminUserId, "DATA_EXPORT", dataset.key, { query: input.query ?? null }, rows.length);
    const stamp = new Date().toISOString().slice(0, 10);
    return { filename: `dietisy-${dataset.key}-${stamp}.csv`, csv, rowCount: rows.length, truncated: total > rows.length };
  }

  private async audit(adminUserId: string, action: string, dataset: string, detail: object, rowCount: number): Promise<void> {
    await this.prisma.adminAuditLog.create({ data: { adminUserId, action, dataset, detail, rowCount } });
  }
}
