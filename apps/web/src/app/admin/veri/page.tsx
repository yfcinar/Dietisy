"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Database, Download, Search } from "lucide-react";
import type { AdminDataCell, AdminDatasetKey } from "@dietisy/shared";
import { trpc } from "@/lib/trpc";
import { PageHeader } from "@/components/layout/PageHeader";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const PAGE_SIZES = [25, 50, 100];

// Veritabanındaki sabit değerlerin Türkçe karşılıkları (ekranda; CSV ham değeri korur).
const VALUE_LABELS: Record<string, string> = {
  CLIENT: "Danışan",
  DIETITIAN: "Diyetisyen",
  ADMIN: "Yönetici",
  PENDING: "Bekliyor",
  VERIFIED: "Onaylı",
  REJECTED: "Reddedildi",
  PAID: "Ödendi",
  CANCELLED: "İptal",
  REFUNDED: "İade",
  SCHEDULED: "Planlandı",
  COMPLETED: "Tamamlandı",
  NO_SHOW: "Gelmedi",
  ONLINE: "Online",
  IN_PERSON: "Yüz yüze",
};

function renderCell(value: AdminDataCell) {
  if (value === null || value === "") return <span className="text-muted-foreground">—</span>;
  if (typeof value === "boolean") return <Badge variant={value ? "success" : "secondary"}>{value ? "Evet" : "Hayır"}</Badge>;
  if (typeof value === "number") return <span className="tabular">{value.toLocaleString("tr-TR")}</span>;
  return VALUE_LABELS[value] ?? value;
}

function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// Yönetici "Veri Merkezi": veri kümelerini toplu görüntüleme, arama, sıralama ve CSV'ye aktarma.
export default function AdminVeriMerkeziPage() {
  const datasetsQuery = trpc.admin.data.datasets.useQuery();
  const [dataset, setDataset] = useState<AdminDatasetKey>("users");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<string | undefined>();
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Arama kutusu yazıldıktan yarım saniye sonra sorgulanır.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const dataQuery = trpc.admin.data.list.useQuery(
    { dataset, query: query || undefined, sortKey, sortDir, page, pageSize },
    { keepPreviousData: true },
  );
  const exportMutation = trpc.admin.data.exportCsv.useMutation({
    onSuccess: (result) => downloadCsv(result.filename, result.csv),
  });

  function selectDataset(key: AdminDatasetKey) {
    setDataset(key);
    setSearch("");
    setQuery("");
    setSortKey(undefined);
    setSortDir("desc");
    setPage(1);
  }

  function toggleSort(key: string) {
    if (sortKey === key) {
      setSortDir((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(1);
  }

  const info = datasetsQuery.data?.find((d) => d.key === dataset);
  const data = dataQuery.data;
  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Veri Merkezi"
        icon={Database}
        description="Veri kümelerini toplu görüntüle, ara, sırala ve CSV olarak indir. Sağlık verisi bu ekranda yer almaz."
      />

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Veri kümeleri">
        {datasetsQuery.data?.map((d) => (
          <button
            key={d.key}
            type="button"
            role="tab"
            aria-selected={dataset === d.key}
            onClick={() => selectDataset(d.key)}
            className={cn(
              "rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
              dataset === d.key ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/50",
            )}
          >
            {d.label}
          </button>
        ))}
      </div>

      <Card className="rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`${info?.label ?? "Veri"} içinde ara...`}
              className="pl-9"
              aria-label="Ara"
            />
          </div>
          <div className="flex items-center gap-3">
            <p className="text-sm text-muted-foreground tabular">
              {data ? `${data.total.toLocaleString("tr-TR")} kayıt` : "Yükleniyor..."}
            </p>
            <Button
              variant="outline"
              className="rounded-full"
              disabled={exportMutation.isLoading}
              onClick={() => exportMutation.mutate({ dataset, query: query || undefined, sortKey, sortDir })}
            >
              <Download className="mr-2 h-4 w-4" />
              {exportMutation.isLoading ? "Hazırlanıyor..." : "CSV indir"}
            </Button>
          </div>
        </div>
        {info && <p className="mt-2 text-xs text-muted-foreground">{info.description}</p>}
        {exportMutation.error && <p className="mt-2 text-sm text-destructive">{exportMutation.error.message}</p>}
        {exportMutation.data?.truncated && (
          <p className="mt-2 text-sm text-foreground/80">
            Dışa aktarma ilk {exportMutation.data.rowCount.toLocaleString("tr-TR")} kayıtla sınırlandı. Aramayı daraltıp tekrar dene.
          </p>
        )}
      </Card>

      {dataQuery.error && <QueryErrorNotice message={dataQuery.error.message} onRetry={() => dataQuery.refetch()} />}

      {data && (
        <Card className="overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {data.columns.map((column) => (
                    <TableHead key={column.key} className="whitespace-nowrap">
                      {column.sortable ? (
                        <button type="button" onClick={() => toggleSort(column.key)} className="inline-flex items-center gap-1 font-semibold hover:text-primary">
                          {column.label}
                          {sortKey === column.key && (sortDir === "asc" ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />)}
                        </button>
                      ) : (
                        column.label
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={data.columns.length} className="py-10 text-center text-muted-foreground">
                      Kayıt bulunamadı.
                    </TableCell>
                  </TableRow>
                )}
                {data.rows.map((row, index) => (
                  <TableRow key={String(row.id ?? index)}>
                    {data.columns.map((column) => (
                      <TableCell key={column.key} className="whitespace-nowrap">
                        {renderCell(row[column.key] ?? null)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm">
            <label className="flex items-center gap-2 text-muted-foreground">
              Sayfa başına
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="h-8 rounded-md border bg-background px-2 text-foreground"
              >
                {PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} aria-label="Önceki sayfa">
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="tabular text-muted-foreground">
                {page} / {pageCount}
              </span>
              <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)} aria-label="Sonraki sayfa">
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Kişisel veri içeren kümelerin görüntülenmesi ve tüm CSV dışa aktarmaları yönetici denetim kaydına yazılır (KVKK).
      </p>
    </div>
  );
}
