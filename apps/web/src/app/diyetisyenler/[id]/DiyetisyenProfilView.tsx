"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BadgeCheck, Briefcase, MapPin, Package, Star } from "lucide-react";
import { resolveAvatarUrl } from "@/components/profile/AvatarUploader";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SESSION_MODE_LABELS } from "@dietisy/shared";
import { TransformationsSection } from "@/components/showcase/TransformationsSection";
import { trpc } from "@/lib/trpc";
import { useAuthStore } from "@/lib/auth-store";
import { ONLINE_PAYMENTS_ENABLED } from "@/lib/features";
import { QueryErrorNotice } from "@/components/QueryErrorNotice";
import { EmptyState } from "@/components/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function DiyetisyenProfilView() {
  const params = useParams<{ id: string }>();
  const { status, user } = useAuthStore();
  const dietitianQuery = trpc.dietitians.getPublicProfile.useQuery({ id: params.id });
  const packagesQuery = trpc.packages.browse.useQuery({ dietitianId: params.id, limit: 50 });
  const reviewsQuery = trpc.reviews.listForDietitian.useQuery({ dietitianId: params.id });
  const isClient = status === "authenticated" && user?.role === "CLIENT";
  const ordersQuery = trpc.orders.listForClient.useQuery(undefined, { enabled: isClient });
  const canReview = isClient && (ordersQuery.data ?? []).some((order) => order.dietitianId === params.id && order.status === "PAID");

  const utils = trpc.useUtils();
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const createReviewMutation = trpc.reviews.create.useMutation({
    onSuccess: () => {
      setReviewError(null);
      setComment("");
      utils.reviews.listForDietitian.invalidate({ dietitianId: params.id });
      utils.dietitians.getPublicProfile.invalidate({ id: params.id });
    },
    onError: (err) => setReviewError(err.message),
  });

  function handleReviewSubmit(event: React.FormEvent) {
    event.preventDefault();
    setReviewError(null);
    createReviewMutation.mutate({ dietitianId: params.id, rating, comment: comment || undefined });
  }

  if (dietitianQuery.isLoading) {
    return <p className="text-muted-foreground">Yükleniyor...</p>;
  }
  if (dietitianQuery.isError) {
    return <QueryErrorNotice message={dietitianQuery.error.message} onRetry={() => dietitianQuery.refetch()} />;
  }
  if (!dietitianQuery.data) {
    return <p className="text-muted-foreground">Diyetisyen bulunamadı.</p>;
  }

  const dietitian = dietitianQuery.data;

  return (
    <div className="grid gap-8 lg:grid-cols-3">
      <div className="space-y-8 lg:col-span-2">
        {/* Profil kartı */}
        <Card className="relative overflow-hidden">
          <div className="h-28 bg-gradient-to-br from-primary to-primary/60" />
          <div className="px-6 pb-6">
            <div className="-mt-12 flex flex-wrap items-end gap-4">
              <Avatar className="h-24 w-24 border-4 border-card shadow-md">
                {dietitian.avatarUrl && <AvatarImage src={resolveAvatarUrl(dietitian.avatarUrl) ?? undefined} alt="" />}
                <AvatarFallback className="bg-primary/10 text-3xl font-semibold text-primary">
                  {dietitian.firstName[0]}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0 pb-1">
                <h1 className="flex items-center gap-2 text-3xl font-extrabold text-foreground">
                  {dietitian.firstName} {dietitian.lastName}
                  {dietitian.verificationStatus === "VERIFIED" && (
                    <BadgeCheck className="h-6 w-6 text-primary" aria-label="Onaylı diyetisyen" />
                  )}
                </h1>
                {dietitian.title && <p className="text-muted-foreground">{dietitian.title}</p>}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {dietitian.averageRating !== null && (
                <span className="flex items-center gap-1 font-medium text-foreground">
                  <Star className="h-4 w-4 fill-warning text-warning" />
                  {dietitian.averageRating.toFixed(1)}
                  <span className="font-normal text-muted-foreground">({reviewsQuery.data?.length ?? 0} yorum)</span>
                </span>
              )}
              {dietitian.city && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {dietitian.city}
                </span>
              )}
              {dietitian.yearsOfExperience !== null && (
                <span className="flex items-center gap-1">
                  <Briefcase className="h-4 w-4" />
                  {dietitian.yearsOfExperience} yıl deneyim
                </span>
              )}
            </div>

            {dietitian.specialties.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-2">
                {dietitian.specialties.map((specialty) => (
                  <Badge key={specialty} variant="secondary">
                    {specialty}
                  </Badge>
                ))}
              </div>
            )}
            {dietitian.bio && (
              <div className="mt-5 border-t pt-5">
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Hakkında</h2>
                <p className="whitespace-pre-line text-foreground/90">{dietitian.bio}</p>
              </div>
            )}
          </div>
        </Card>

        <TransformationsSection dietitianId={params.id} />

        <section>
          <h2 className="mb-3 text-xl font-bold text-foreground">Yorumlar</h2>

          {canReview && (
            <form
              onSubmit={handleReviewSubmit}
              className="mb-6 flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-sm"
            >
              <div className="space-y-1.5">
                <Label>Puan</Label>
                <Select value={String(rating)} onValueChange={(value) => setRating(Number(value))}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[5, 4, 3, 2, 1].map((value) => (
                      <SelectItem key={value} value={String(value)}>
                        {value} yıldız
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comment">Yorum (opsiyonel)</Label>
                <Textarea id="comment" rows={3} value={comment} onChange={(event) => setComment(event.target.value)} />
              </div>
              {reviewError && <p className="text-sm text-destructive">{reviewError}</p>}
              <Button type="submit" disabled={createReviewMutation.isLoading} className="self-start">
                {createReviewMutation.isLoading ? "Gönderiliyor..." : "Yorumu Gönder"}
              </Button>
            </form>
          )}

          {reviewsQuery.data && reviewsQuery.data.length === 0 && <EmptyState title="Henüz yorum yapılmamış" />}
          <ul className="space-y-3">
            {reviewsQuery.data?.map((review) => (
              <li key={review.id} className="rounded-2xl border bg-card p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-foreground">
                    {review.clientFirstName} {review.clientLastName}
                  </span>
                  <div className="flex">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={i < review.rating ? "h-4 w-4 fill-warning text-warning" : "h-4 w-4 text-muted-foreground/30"}
                      />
                    ))}
                  </div>
                </div>
                {review.comment && <p className="mt-2 text-sm text-foreground/90">{review.comment}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Paketler: büyük ekranda sağda sabit */}
      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <h2 className="text-xl font-bold text-foreground">Paketler</h2>
        {packagesQuery.data && packagesQuery.data.items.length === 0 && (
          <EmptyState icon={Package} title="Aktif paket yok" description="Bu diyetisyenin şu anda aktif bir paketi yok." />
        )}
        {packagesQuery.data?.items.map((pkg) => (
          <Card key={pkg.id} className="space-y-3 p-5 transition-shadow hover:shadow-lg hover:shadow-primary/10">
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold text-foreground">{pkg.title}</p>
              <p className="shrink-0 text-xl font-bold text-foreground">
                {pkg.price} <span className="text-xs font-medium text-muted-foreground">{pkg.currency}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline" className="font-normal">
                {pkg.durationDays} gün
              </Badge>
              {pkg.sessionCount ? (
                <Badge variant="outline" className="font-normal">
                  {pkg.sessionCount} görüşme
                </Badge>
              ) : null}
              <Badge variant="outline" className="font-normal">
                {SESSION_MODE_LABELS[pkg.sessionMode]}
              </Badge>
            </div>
            {pkg.description && <p className="text-sm text-muted-foreground">{pkg.description}</p>}
            {!ONLINE_PAYMENTS_ENABLED ? (
              <Button type="button" disabled className="w-full">
                Online ödeme yakında
              </Button>
            ) : isClient ? (
              <Button asChild className="w-full">
                <Link href={`/danisan/satin-al/${pkg.id}`}>Satın Al</Link>
              </Button>
            ) : (
              <Button
                type="button"
                disabled
                title="Satın almak için danışan hesabıyla giriş yapmalısınız"
                className="w-full"
              >
                Satın Al
              </Button>
            )}
          </Card>
        ))}
      </aside>
    </div>
  );
}
