"use client";

import { PageHeader } from "@/components/layout/PageHeader";
import { useState } from "react";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 20;

export default function MakalelerPage() {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const articlesQuery = trpc.articles.list.useQuery({ limit });

  return (
    <div>
      <PageHeader icon={BookOpen} title="Makaleler" description="Diyetisyenlerden güvenilir beslenme yazıları." />

      {articlesQuery.isLoading && (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-lg" />
          ))}
        </div>
      )}
      {articlesQuery.isError && (
        <QueryErrorNotice message={articlesQuery.error.message} onRetry={() => articlesQuery.refetch()} />
      )}
      {articlesQuery.data && articlesQuery.data.items.length === 0 && (
        <EmptyState icon={BookOpen} title="Henüz yayınlanmış bir makale yok" />
      )}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {articlesQuery.data?.items.map((article) => (
          <Link key={article.id} href={`/makaleler/${article.slug}`} className="group">
            <Card className="flex h-full flex-col overflow-hidden transition-all group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:shadow-primary/10">
              <div className="relative flex h-28 items-center justify-center bg-gradient-to-br from-primary/90 to-primary/60">
                <div
                  aria-hidden
                  className="absolute inset-0 bg-[radial-gradient(60%_80%_at_80%_0%,hsl(0_0%_100%/0.22),transparent)]"
                />
                <BookOpen className="relative h-10 w-10 text-primary-foreground/90" />
              </div>
              <div className="flex flex-1 flex-col gap-3 p-5">
                <p className="text-lg font-semibold leading-snug text-foreground group-hover:text-primary">
                  {article.title}
                </p>
                {article.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {article.tags.slice(0, 3).map((tag) => (
                      <Badge key={tag} variant="secondary" className="font-normal">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
                <div className="mt-auto flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                  <span>
                    {article.authorFirstName} {article.authorLastName}
                    {article.publishedAt && ` · ${new Date(article.publishedAt).toLocaleDateString("tr-TR")}`}
                  </span>
                  <span className="font-medium text-primary">Oku →</span>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {articlesQuery.data && articlesQuery.data.items.length < articlesQuery.data.total && (
        <Button variant="outline" className="mt-6" onClick={() => setLimit((current) => current + PAGE_SIZE)}>
          Daha Fazla Yükle
        </Button>
      )}
    </div>
  );
}
