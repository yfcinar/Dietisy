"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Download, FileUp, TriangleAlert } from "lucide-react";
import {
  FOOD_BULK_MAX_ROWS,
  FOOD_BULK_TEMPLATE_CSV,
  mapFoodBulkTable,
  parseCsv,
  type FoodBulkImportResult,
  type FoodBulkRawRow,
  type FoodBulkRowStatus,
} from "@dietisy/shared";
import { trpc } from "@/lib/trpc";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<FoodBulkRowStatus, { label: string; variant: "success" | "secondary" | "warning" | "destructive" }> = {
  NEW: { label: "Yeni", variant: "success" },
  UPDATE: { label: "Güncellenecek", variant: "warning" },
  DUPLICATE: { label: "Atlanacak", variant: "secondary" },
  INVALID: { label: "Hatalı", variant: "destructive" },
};

function downloadTemplate() {
  const url = URL.createObjectURL(new Blob([FOOD_BULK_TEMPLATE_CSV], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "dietisy-besin-sablonu.csv";
  link.click();
  URL.revokeObjectURL(url);
}

// Toplu besin ekleme: CSV yükle → kaynağı seç → önizle (hiçbir şey yazılmaz) → içe aktar.
export default function BulkFoodImportPage() {
  const sourcesQuery = trpc.admin.foodSources.list.useQuery();
  const [sourceId, setSourceId] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [rows, setRows] = useState<FoodBulkRawRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [notices, setNotices] = useState<string[]>([]);
  const [duplicateMode, setDuplicateMode] = useState<"skip" | "update">("skip");
  const [markVerified, setMarkVerified] = useState(false);
  const [preview, setPreview] = useState<FoodBulkImportResult | null>(null);
  const [imported, setImported] = useState<FoodBulkImportResult | null>(null);
  const [filter, setFilter] = useState<FoodBulkRowStatus | "ALL">("ALL");

  const importMutation = trpc.admin.foods.bulkImport.useMutation();

  async function onFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    setPreview(null);
    setImported(null);
    setParseError(null);
    setNotices([]);
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setParseError("Dosya 2 MB'tan büyük olamaz.");
      return;
    }
    const mapped = mapFoodBulkTable(parseCsv(await file.text()));
    setFileName(file.name);
    if (mapped.missingRequired.length > 0) {
      setRows([]);
      setParseError(`Dosyada zorunlu sütun(lar) bulunamadı: ${mapped.missingRequired.join(", ")}. Şablonu indirip başlıkları kontrol et.`);
      return;
    }
    if (mapped.rows.length === 0) {
      setRows([]);
      setParseError("Dosyada veri satırı yok.");
      return;
    }
    if (mapped.rows.length > FOOD_BULK_MAX_ROWS) {
      setRows([]);
      setParseError(`Tek seferde en fazla ${FOOD_BULK_MAX_ROWS} satır yüklenebilir (dosyada ${mapped.rows.length} var). Dosyayı bölüp tekrar dene.`);
      return;
    }
    setRows(mapped.rows);
    if (mapped.ignoredHeaders.length > 0) setNotices([`Tanınmayan sütunlar yok sayıldı: ${mapped.ignoredHeaders.join(", ")}`]);
  }

  function run(dryRun: boolean) {
    importMutation.mutate(
      { sourceId, rows, duplicateMode, markVerified, dryRun },
      {
        onSuccess: (result) => {
          setFilter("ALL");
          if (dryRun) setPreview(result);
          else setImported(result);
        },
      },
    );
  }

  const result = imported ?? preview;
  const visibleRows = result ? result.rows.filter((r) => filter === "ALL" || r.status === filter) : [];
  const writable = preview ? preview.summary.created + preview.summary.updated : 0;
  const canPreview = Boolean(sourceId) && rows.length > 0 && !importMutation.isLoading;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Toplu besin ekle"
        icon={FileUp}
        description="CSV dosyasından yüzlerce besini tek seferde ekle. Önce önizlersin, onaylamadan hiçbir şey kaydedilmez."
        actions={
          <Button asChild variant="outline" className="rounded-full">
            <Link href="/admin/besinler">
              <ArrowLeft className="mr-2 h-4 w-4" /> Besinlere dön
            </Link>
          </Button>
        }
      />

      <Card className="space-y-5 rounded-3xl p-5 sm:p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="bulk-source">1. Besin kaynağı</Label>
            <select
              id="bulk-source"
              value={sourceId}
              onChange={(e) => {
                setSourceId(e.target.value);
                setPreview(null);
              }}
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm"
            >
              <option value="">Kaynak seçin</option>
              {sourcesQuery.data?.map((source) => (
                <option key={source.id} value={source.id}>
                  {source.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              Besinlerin dayandığı kaynak. Yoksa önce <Link href="/admin/kaynaklar" className="text-primary underline">Besin Kaynakçası</Link>'ndan ekle.
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="bulk-file">2. CSV dosyası</Label>
            <input
              id="bulk-file"
              type="file"
              accept=".csv,text/csv,text/plain"
              onChange={onFile}
              className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground"
            />
            <button type="button" onClick={downloadTemplate} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
              <Download className="h-3.5 w-3.5" /> Örnek şablonu indir
            </button>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Sütunlar: <b>Besin, Kategori, kcal, Protein, Karbonhidrat, Yağ</b> zorunlu; İngilizce adı, Lif, Şeker, Porsiyon, Porsiyon gram isteğe bağlı. Değerler
          <b> 100 g başınadır</b>. Excel'den "CSV (UTF-8)" olarak kaydet. En fazla {FOOD_BULK_MAX_ROWS} satır.
        </p>

        {parseError && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {parseError}
          </p>
        )}
        {fileName && rows.length > 0 && (
          <p className="text-sm text-foreground/80">
            <b>{fileName}</b>: {rows.length} satır okundu.
          </p>
        )}
        {notices.map((n) => (
          <p key={n} className="text-xs text-muted-foreground">
            {n}
          </p>
        ))}

        <div className="grid gap-4 md:grid-cols-2">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-foreground">3. Aynı adda besin varsa</legend>
            {(
              [
                ["skip", "Atla (mevcut besini değiştirme)"],
                ["update", "Besin değerlerini güncelle"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex items-center gap-2 text-sm">
                <input type="radio" name="dupMode" checked={duplicateMode === value} onChange={() => { setDuplicateMode(value); setPreview(null); }} />
                {label}
              </label>
            ))}
          </fieldset>
          <label className="flex items-start gap-2 self-end text-sm">
            <input type="checkbox" className="mt-1" checked={markVerified} onChange={(e) => setMarkVerified(e.target.checked)} />
            <span>
              Besinleri <b>doğrulanmış</b> olarak işaretle
              <span className="block text-xs text-muted-foreground">İşaretlemezsen "Besin Onayı" listesinde onay bekler.</span>
            </span>
          </label>
        </div>

        <Button className="rounded-full" disabled={!canPreview} onClick={() => run(true)}>
          {importMutation.isLoading && !imported ? "Kontrol ediliyor..." : "Önizle (kaydetme)"}
        </Button>
        {importMutation.error && <p className="text-sm text-destructive">{importMutation.error.message}</p>}
      </Card>

      {result && (
        <Card className="space-y-4 rounded-3xl p-5 sm:p-6">
          {imported ? (
            <div className="flex items-center gap-2 text-primary">
              <CheckCircle2 className="h-5 w-5" />
              <p className="font-display text-lg font-bold">
                İçe aktarma tamamlandı: {imported.summary.created} eklendi, {imported.summary.updated} güncellendi.
              </p>
            </div>
          ) : (
            <p className="font-display text-lg font-bold text-foreground">Önizleme: henüz hiçbir şey kaydedilmedi</p>
          )}

          <div className="flex flex-wrap gap-2">
            {(["ALL", "NEW", "UPDATE", "DUPLICATE", "INVALID"] as const).map((key) => {
              const count = key === "ALL" ? result.summary.total : result.rows.filter((r) => r.status === key).length;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={cn(
                    "rounded-full border px-3 py-1.5 text-sm font-semibold",
                    filter === key ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                  )}
                >
                  {key === "ALL" ? "Tümü" : STATUS_LABEL[key].label} · {count}
                </button>
              );
            })}
          </div>

          <div className="max-h-[28rem] overflow-auto rounded-2xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Satır</TableHead>
                  <TableHead>Besin</TableHead>
                  <TableHead className="w-36">Durum</TableHead>
                  <TableHead>Ayrıntı</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleRows.map((row) => (
                  <TableRow key={row.line}>
                    <TableCell className="tabular text-muted-foreground">{row.line}</TableCell>
                    <TableCell className="font-medium">{row.name || "—"}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_LABEL[row.status].variant}>{STATUS_LABEL[row.status].label}</Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.messages.length === 0 ? "—" : row.messages.map((m) => (
                        <span key={m} className={cn("block", row.status === "NEW" && "text-warning")}>
                          {row.status === "NEW" && <TriangleAlert className="mr-1 inline h-3.5 w-3.5" />}
                          {m}
                        </span>
                      ))}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {preview && !imported && (
            <div className="flex flex-wrap items-center gap-3 border-t pt-4">
              <Button className="rounded-full" disabled={writable === 0 || importMutation.isLoading} onClick={() => run(false)}>
                {importMutation.isLoading ? "İçe aktarılıyor..." : `${writable} besini içe aktar`}
              </Button>
              <p className="text-sm text-muted-foreground">
                {preview.summary.invalid + preview.summary.skipped > 0
                  ? `${preview.summary.invalid} hatalı ve ${preview.summary.skipped} tekrar eden satır atlanacak.`
                  : "Tüm satırlar geçerli."}
              </p>
            </div>
          )}
          {imported && (
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/admin/veri">Veri Merkezi'nde gör</Link>
            </Button>
          )}
        </Card>
      )}
    </div>
  );
}
