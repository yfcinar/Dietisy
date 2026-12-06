"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, MapPin, Search, Sparkles, Star, Stethoscope, Users, Video } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";
import { PageHeader } from "@/components/layout/PageHeader";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { resolveAvatarUrl } from "@/components/profile/AvatarUploader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const PAGE_SIZE = 20;

interface CardDietitian {
  id: string;
  firstName: string;
  lastName: string;
  avatarUrl: string | null;
  title: string | null;
  specialties: string[];
  averageRating: number | null;
  city: string | null;
  verificationStatus: string;
}

function DietitianAvatar({ dietitian, size = "h-14 w-14" }: { dietitian: CardDietitian; size?: string }) {
  return (
    <Avatar className={size}>
      {dietitian.avatarUrl && <AvatarImage src={resolveAvatarUrl(dietitian.avatarUrl) ?? undefined} alt="" />}
      <AvatarFallback className="bg-primary/10 text-lg font-semibold text-primary">{dietitian.firstName[0]}</AvatarFallback>
    </Avatar>
  );
}

function Rating({ value, count }: { value: number | null; count?: number }) {
  if (value === null) return <span className="text-xs text-muted-foreground">Henüz puan yok</span>;
  return (
    <span className="flex items-center gap-1 text-sm font-medium text-foreground">
      <Star className="h-4 w-4 fill-warning text-warning" />
      {value.toFixed(1)}
      {count !== undefined && <span className="font-normal text-muted-foreground">({count})</span>}
    </span>
  );
}

export default function DiyetisyenlerPage() {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const searchQuery = trpc.dietitians.search.useQuery({ query: query || undefined, limit });
  // Ana sayfadaki arama kutusu /diyetisyenler?q=... ile gelir; URL yalnızca ilk yüklemede okunur.
  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("q");
    if (initial) setQuery(initial);
  }, []);
  const role = useAuthStore((state) => state.user?.role);
  const recommendedQuery = trpc.dietitians.recommended.useQuery({ limit: 6 }, { enabled: role === "CLIENT" });

  const total = searchQuery.data?.total;

  return (
    <div>
      <PageHeader
        icon={Stethoscope}
        title="Diyetisyenler"
        description="Uzmanlık alanına, isme veya şehre göre onaylı diyetisyenleri keşfet; sana uygun olanı seç."
      />

      <div className="relative mb-8">
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="text"
          placeholder="İsim veya uzmanlık ara... (örn. sporcu beslenmesi)"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setLimit(PAGE_SIZE);
          }}
          className="h-12 rounded-full pl-12 text-base shadow-sm"
        />
      </div>

      {role === "CLIENT" && !query && recommendedQuery.data && recommendedQuery.data.items.length > 0 && (
        <section className="mb-12">
          <h2 className="mb-1 flex items-center gap-2 text-xl font-semibold text-foreground">
            <Sparkles className="h-5 w-5 text-primary" />
            Sizin için önerilenler
          </h2>
          {recommendedQuery.data.personalized ? (
            <p className="mb-4 text-sm text-muted-foreground">
              Hedefiniz, şehriniz, görüşme tercihiniz ve bütçenize göre sıralandı. Sıralama yalnızca uygunluk ve
              kaliteye dayanır; reklam veya komisyon sıralamayı etkilemez.
            </p>
          ) : (
            <p className="mb-4 text-sm text-muted-foreground">
              Size daha iyi öneriler sunabilmemiz için{" "}
              <Link href="/danisan/profil" className="font-medium text-primary hover:underline">
                profilinizi tamamlayın
              </Link>
              . Şimdilik genel kaliteye göre sıralandı.
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {recommendedQuery.data.items.map((dietitian) => (
              <Link key={dietitian.id} href={`/diyetisyenler/${dietitian.id}`} className="group">
                <Card className="h-full border-primary/20 p-5 transition-all group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:shadow-primary/10">
                  <div className="flex items-start gap-4">
                    <DietitianAvatar dietitian={dietitian} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="flex items-center gap-1.5 font-semibold text-foreground">
                          {dietitian.firstName} {dietitian.lastName}
                          {dietitian.verificationStatus === "VERIFIED" && <BadgeCheck className="h-4 w-4 text-primary" />}
                        </p>
                        {recommendedQuery.data.personalized && <Badge variant="success">%{dietitian.score} uyum</Badge>}
                      </div>
                      {dietitian.title && <p className="text-sm text-muted-foreground">{dietitian.title}</p>}
                    </div>
                  </div>
                  {dietitian.reasons.length > 0 && recommendedQuery.data.personalized && (
                    <ul className="mt-3 space-y-1 text-xs text-foreground/80">
                      {dietitian.reasons.slice(0, 3).map((reason) => (
                        <li key={reason} className="flex gap-1.5">
                          <span className="text-primary">✓</span>
                          {reason}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3 text-xs text-muted-foreground">
                    <Rating value={dietitian.averageRating} count={dietitian.reviewCount} />
                    {dietitian.city && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {dietitian.city}
                      </span>
                    )}
                    {dietitian.sessionModes.includes("ONLINE") && (
                      <Badge variant="outline">
                        <Video className="mr-1 h-3 w-3" />
                        Online
                      </Badge>
                    )}
                    {dietitian.sessionModes.includes("IN_PERSON") && <Badge variant="outline">Yüz yüze</Badge>}
                    {dietitian.startingPrice !== null && (
                      <span className="ml-auto text-sm font-semibold text-foreground">{dietitian.startingPrice} TRY&apos;den</span>
                    )}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="mb-4 flex items-end justify-between">
        <h2 className="text-xl font-semibold text-foreground">Tüm diyetisyenler</h2>
        {total !== undefined && <span className="text-sm text-muted-foreground">{total} sonuç</span>}
      </div>

      {searchQuery.isLoading && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      )}
      {searchQuery.isError && (
        <QueryErrorNotice message={searchQuery.error.message} onRetry={() => searchQuery.refetch()} />
      )}
      {searchQuery.data && searchQuery.data.items.length === 0 && (
        <EmptyState icon={Users} title="Sonuç bulunamadı" description="Farklı bir isim veya uzmanlık deneyin." />
      )}

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {searchQuery.data?.items.map((dietitian) => (
          <Link key={dietitian.id} href={`/diyetisyenler/${dietitian.id}`} className="group">
            <Card className="flex h-full flex-col gap-3 p-5 transition-all group-hover:-translate-y-0.5 group-hover:shadow-lg group-hover:shadow-primary/10">
              <div className="flex items-center gap-4">
                <DietitianAvatar dietitian={dietitian} />
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 font-semibold text-foreground">
                    <span className="truncate">
                      {dietitian.firstName} {dietitian.lastName}
                    </span>
                    {dietitian.verificationStatus === "VERIFIED" && (
                      <BadgeCheck className="h-4 w-4 shrink-0 text-primary" aria-label="Onaylı" />
                    )}
                  </p>
                  {dietitian.title && <p className="line-clamp-2 text-sm text-muted-foreground">{dietitian.title}</p>}
                </div>
              </div>
              {dietitian.specialties.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {dietitian.specialties.slice(0, 3).map((specialty) => (
                    <Badge key={specialty} variant="secondary" className="font-normal">
                      {specialty}
                    </Badge>
                  ))}
                </div>
              )}
              <div className="mt-auto flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                <Rating value={dietitian.averageRating} />
                {dietitian.city && (
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {dietitian.city}
                  </span>
                )}
              </div>
            </Card>
          </Link>
        ))}
      </div>

      {searchQuery.data && searchQuery.data.items.length < searchQuery.data.total && (
        <div className="mt-8 text-center">
          <Button variant="outline" size="lg" onClick={() => setLimit((current) => current + PAGE_SIZE)}>
            Daha fazla yükle
          </Button>
        </div>
      )}
    </div>
  );
}
