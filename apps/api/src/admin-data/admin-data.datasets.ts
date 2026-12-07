import type { Prisma } from "@dietisy/db";
import type { AdminDataCell, AdminDatasetKey } from "@dietisy/shared";
import type { PrismaService } from "../prisma/prisma.service";

// Veri Merkezi veri kümeleri: her biri salt okunur, arama + sıralama + sayfalama destekler.
// KVKK: hiçbir kümede sağlık verisi (kilo, ölçüm, tıbbi not, diyet içeriği, mesaj) yer almaz.

export type DataRow = Record<string, AdminDataCell>;

export interface LoadParams {
  query?: string;
  sortKey?: string;
  sortDir: "asc" | "desc";
  skip: number;
  take: number;
}

export interface DatasetDefinition {
  key: AdminDatasetKey;
  label: string;
  description: string;
  // Yönetici denetim kaydına yazılan, kişisel veri içeren kümeler.
  sensitive: boolean;
  columns: Array<{ key: string; label: string; sortable?: boolean }>;
  load: (prisma: PrismaService, params: LoadParams) => Promise<{ rows: DataRow[]; total: number }>;
}

const dateFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" });
const fmt = (date: Date | null | undefined): string | null => (date ? dateFormat.format(date) : null);
const num = (value: { toString(): string } | null | undefined): number | null => (value == null ? null : Number(value.toString()));
const fullName = (user: { firstName: string; lastName: string } | null | undefined): string | null =>
  user ? `${user.firstName} ${user.lastName}` : null;

function sortBy(params: LoadParams, allowed: Record<string, (dir: "asc" | "desc") => object>, fallback: object): object {
  const builder = params.sortKey ? allowed[params.sortKey] : undefined;
  return builder ? builder(params.sortDir) : fallback;
}

const contains = (value: string) => ({ contains: value, mode: "insensitive" as const });

export const DATASETS: DatasetDefinition[] = [
  {
    key: "users",
    label: "Kullanıcılar",
    description: "Tüm hesaplar (danışan, diyetisyen, yönetici).",
    sensitive: true,
    columns: [
      { key: "name", label: "Ad Soyad", sortable: true },
      { key: "email", label: "E-posta", sortable: true },
      { key: "role", label: "Rol", sortable: true },
      { key: "isActive", label: "Aktif", sortable: true },
      { key: "emailVerified", label: "E-posta doğrulandı", sortable: true },
      { key: "createdAt", label: "Kayıt tarihi", sortable: true },
      { key: "deletionScheduledFor", label: "Silinme planı" },
    ],
    async load(prisma, params) {
      const where: Prisma.UserWhereInput = params.query
        ? { OR: [{ email: contains(params.query) }, { firstName: contains(params.query) }, { lastName: contains(params.query) }] }
        : {};
      const orderBy = sortBy(
        params,
        {
          name: (d) => [{ firstName: d }, { lastName: d }],
          email: (d) => ({ email: d }),
          role: (d) => ({ role: d }),
          isActive: (d) => ({ isActive: d }),
          emailVerified: (d) => ({ isEmailVerified: d }),
          createdAt: (d) => ({ createdAt: d }),
        },
        { createdAt: "desc" },
      );
      const [rows, total] = await prisma.$transaction([
        prisma.user.findMany({ where, orderBy: orderBy as never, skip: params.skip, take: params.take }),
        prisma.user.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((u) => ({
          id: u.id,
          name: `${u.firstName} ${u.lastName}`,
          email: u.email,
          role: u.role,
          isActive: u.isActive,
          emailVerified: u.isEmailVerified,
          createdAt: fmt(u.createdAt),
          deletionScheduledFor: fmt(u.deletionScheduledFor),
        })),
      };
    },
  },
  {
    key: "dietitians",
    label: "Diyetisyenler",
    description: "Diyetisyen profilleri ve onay durumları.",
    sensitive: true,
    columns: [
      { key: "name", label: "Ad Soyad" },
      { key: "email", label: "E-posta" },
      { key: "title", label: "Ünvan", sortable: true },
      { key: "city", label: "Şehir", sortable: true },
      { key: "verificationStatus", label: "Onay", sortable: true },
      { key: "averageRating", label: "Puan", sortable: true },
      { key: "yearsOfExperience", label: "Deneyim (yıl)", sortable: true },
      { key: "createdAt", label: "Kayıt tarihi", sortable: true },
    ],
    async load(prisma, params) {
      const where: Prisma.DietitianProfileWhereInput = params.query
        ? {
            OR: [
              { title: contains(params.query) },
              { city: contains(params.query) },
              { user: { email: contains(params.query) } },
              { user: { firstName: contains(params.query) } },
              { user: { lastName: contains(params.query) } },
            ],
          }
        : {};
      const orderBy = sortBy(
        params,
        {
          title: (d) => ({ title: d }),
          city: (d) => ({ city: d }),
          verificationStatus: (d) => ({ verificationStatus: d }),
          averageRating: (d) => ({ averageRating: d }),
          yearsOfExperience: (d) => ({ yearsOfExperience: d }),
          createdAt: (d) => ({ createdAt: d }),
        },
        { createdAt: "desc" },
      );
      const [rows, total] = await prisma.$transaction([
        prisma.dietitianProfile.findMany({ where, include: { user: true }, orderBy: orderBy as never, skip: params.skip, take: params.take }),
        prisma.dietitianProfile.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((d) => ({
          id: d.id,
          name: fullName(d.user),
          email: d.user.email,
          title: d.title,
          city: d.city,
          verificationStatus: d.verificationStatus,
          averageRating: num(d.averageRating),
          yearsOfExperience: d.yearsOfExperience,
          createdAt: fmt(d.createdAt),
        })),
      };
    },
  },
  {
    key: "clients",
    label: "Danışanlar",
    description: "Danışan hesapları (yalnızca iletişim özeti; sağlık verisi gösterilmez).",
    sensitive: true,
    columns: [
      { key: "name", label: "Ad Soyad" },
      { key: "email", label: "E-posta" },
      { key: "city", label: "Şehir", sortable: true },
      { key: "createdAt", label: "Kayıt tarihi", sortable: true },
    ],
    async load(prisma, params) {
      const where: Prisma.ClientProfileWhereInput = params.query
        ? {
            OR: [
              { city: contains(params.query) },
              { user: { email: contains(params.query) } },
              { user: { firstName: contains(params.query) } },
              { user: { lastName: contains(params.query) } },
            ],
          }
        : {};
      const orderBy = sortBy(params, { city: (d) => ({ city: d }), createdAt: (d) => ({ createdAt: d }) }, { createdAt: "desc" });
      const [rows, total] = await prisma.$transaction([
        prisma.clientProfile.findMany({ where, include: { user: true }, orderBy: orderBy as never, skip: params.skip, take: params.take }),
        prisma.clientProfile.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((c) => ({ id: c.id, name: fullName(c.user), email: c.user.email, city: c.city, createdAt: fmt(c.createdAt) })),
      };
    },
  },
  {
    key: "foods",
    label: "Besinler",
    description: "Besin veritabanı (100 g başına değerler).",
    sensitive: false,
    columns: [
      { key: "name", label: "Besin", sortable: true },
      { key: "category", label: "Kategori", sortable: true },
      { key: "source", label: "Kaynak" },
      { key: "calories", label: "kcal" },
      { key: "protein", label: "Protein (g)" },
      { key: "carbs", label: "Karbonhidrat (g)" },
      { key: "fat", label: "Yağ (g)" },
      { key: "isVerified", label: "Doğrulandı", sortable: true },
      { key: "createdAt", label: "Eklenme", sortable: true },
    ],
    async load(prisma, params) {
      const where: Prisma.FoodItemWhereInput = params.query
        ? { OR: [{ name: contains(params.query) }, { nameEn: contains(params.query) }, { category: contains(params.query) }] }
        : {};
      const orderBy = sortBy(
        params,
        {
          name: (d) => ({ name: d }),
          category: (d) => ({ category: d }),
          isVerified: (d) => ({ isVerified: d }),
          createdAt: (d) => ({ createdAt: d }),
        },
        { name: "asc" },
      );
      const [rows, total] = await prisma.$transaction([
        prisma.foodItem.findMany({
          where,
          include: { source: true, nutrientData: true },
          orderBy: orderBy as never,
          skip: params.skip,
          take: params.take,
        }),
        prisma.foodItem.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((f) => ({
          id: f.id,
          name: f.name,
          category: f.category,
          source: f.source.name,
          calories: num(f.nutrientData?.calories),
          protein: num(f.nutrientData?.protein),
          carbs: num(f.nutrientData?.carbs),
          fat: num(f.nutrientData?.fat),
          isVerified: f.isVerified,
          createdAt: fmt(f.createdAt),
        })),
      };
    },
  },
  {
    key: "recipes",
    label: "Tarifler",
    description: "Diyetisyenlerin hazırladığı tarifler.",
    sensitive: false,
    columns: [
      { key: "name", label: "Tarif", sortable: true },
      { key: "creator", label: "Hazırlayan" },
      { key: "servings", label: "Porsiyon", sortable: true },
      { key: "isPublic", label: "Herkese açık", sortable: true },
      { key: "createdAt", label: "Tarih", sortable: true },
    ],
    async load(prisma, params) {
      const where: Prisma.RecipeWhereInput = params.query ? { name: contains(params.query) } : {};
      const orderBy = sortBy(
        params,
        {
          name: (d) => ({ name: d }),
          servings: (d) => ({ servings: d }),
          isPublic: (d) => ({ isPublic: d }),
          createdAt: (d) => ({ createdAt: d }),
        },
        { createdAt: "desc" },
      );
      const [rows, total] = await prisma.$transaction([
        prisma.recipe.findMany({ where, include: { createdByUser: true }, orderBy: orderBy as never, skip: params.skip, take: params.take }),
        prisma.recipe.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((r) => ({
          id: r.id,
          name: r.name,
          creator: fullName(r.createdByUser),
          servings: r.servings,
          isPublic: r.isPublic,
          createdAt: fmt(r.createdAt),
        })),
      };
    },
  },
  {
    key: "packages",
    label: "Paketler",
    description: "Diyetisyenlerin sattığı paketler.",
    sensitive: false,
    columns: [
      { key: "title", label: "Paket", sortable: true },
      { key: "dietitian", label: "Diyetisyen" },
      { key: "durationDays", label: "Süre (gün)", sortable: true },
      { key: "sessionCount", label: "Seans", sortable: true },
      { key: "price", label: "Fiyat", sortable: true },
      { key: "currency", label: "Para birimi" },
      { key: "isActive", label: "Aktif", sortable: true },
      { key: "createdAt", label: "Tarih", sortable: true },
    ],
    async load(prisma, params) {
      const where: Prisma.PackageWhereInput = params.query
        ? { OR: [{ title: contains(params.query) }, { dietitian: { user: { firstName: contains(params.query) } } }, { dietitian: { user: { lastName: contains(params.query) } } }] }
        : {};
      const orderBy = sortBy(
        params,
        {
          title: (d) => ({ title: d }),
          durationDays: (d) => ({ durationDays: d }),
          sessionCount: (d) => ({ sessionCount: d }),
          price: (d) => ({ price: d }),
          isActive: (d) => ({ isActive: d }),
          createdAt: (d) => ({ createdAt: d }),
        },
        { createdAt: "desc" },
      );
      const [rows, total] = await prisma.$transaction([
        prisma.package.findMany({ where, include: { dietitian: { include: { user: true } } }, orderBy: orderBy as never, skip: params.skip, take: params.take }),
        prisma.package.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((p) => ({
          id: p.id,
          title: p.title,
          dietitian: fullName(p.dietitian.user),
          durationDays: p.durationDays,
          sessionCount: p.sessionCount,
          price: num(p.price),
          currency: p.currency,
          isActive: p.isActive,
          createdAt: fmt(p.createdAt),
        })),
      };
    },
  },
  {
    key: "orders",
    label: "Siparişler",
    description: "Paket siparişleri, komisyon ve diyetisyen payı.",
    sensitive: true,
    columns: [
      { key: "createdAt", label: "Tarih", sortable: true },
      { key: "package", label: "Paket" },
      { key: "client", label: "Danışan" },
      { key: "dietitian", label: "Diyetisyen" },
      { key: "amount", label: "Tutar", sortable: true },
      { key: "commissionAmount", label: "Komisyon" },
      { key: "dietitianPayoutAmount", label: "Diyetisyen payı" },
      { key: "status", label: "Durum", sortable: true },
    ],
    async load(prisma, params) {
      const where: Prisma.OrderWhereInput = params.query
        ? { OR: [{ package: { title: contains(params.query) } }, { client: { user: { email: contains(params.query) } } }, { dietitian: { user: { email: contains(params.query) } } }] }
        : {};
      const orderBy = sortBy(
        params,
        { createdAt: (d) => ({ createdAt: d }), amount: (d) => ({ amount: d }), status: (d) => ({ status: d }) },
        { createdAt: "desc" },
      );
      const [rows, total] = await prisma.$transaction([
        prisma.order.findMany({
          where,
          include: { package: true, client: { include: { user: true } }, dietitian: { include: { user: true } } },
          orderBy: orderBy as never,
          skip: params.skip,
          take: params.take,
        }),
        prisma.order.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((o) => ({
          id: o.id,
          createdAt: fmt(o.createdAt),
          package: o.package.title,
          client: fullName(o.client.user),
          dietitian: fullName(o.dietitian.user),
          amount: num(o.amount),
          commissionAmount: num(o.commissionAmount),
          dietitianPayoutAmount: num(o.dietitianPayoutAmount),
          status: o.status,
        })),
      };
    },
  },
  {
    key: "appointments",
    label: "Randevular",
    description: "Randevu takvimi (içerik veya sağlık notu içermez).",
    sensitive: true,
    columns: [
      { key: "scheduledAt", label: "Zaman", sortable: true },
      { key: "client", label: "Danışan" },
      { key: "dietitian", label: "Diyetisyen" },
      { key: "type", label: "Tür", sortable: true },
      { key: "durationMinutes", label: "Süre (dk)" },
      { key: "status", label: "Durum", sortable: true },
    ],
    async load(prisma, params) {
      const where: Prisma.AppointmentWhereInput = params.query
        ? { OR: [{ client: { user: { email: contains(params.query) } } }, { dietitian: { user: { email: contains(params.query) } } }] }
        : {};
      const orderBy = sortBy(
        params,
        { scheduledAt: (d) => ({ scheduledAt: d }), type: (d) => ({ type: d }), status: (d) => ({ status: d }) },
        { scheduledAt: "desc" },
      );
      const [rows, total] = await prisma.$transaction([
        prisma.appointment.findMany({
          where,
          include: { client: { include: { user: true } }, dietitian: { include: { user: true } } },
          orderBy: orderBy as never,
          skip: params.skip,
          take: params.take,
        }),
        prisma.appointment.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((a) => ({
          id: a.id,
          scheduledAt: fmt(a.scheduledAt),
          client: fullName(a.client.user),
          dietitian: fullName(a.dietitian.user),
          type: a.type,
          durationMinutes: a.durationMinutes,
          status: a.status,
        })),
      };
    },
  },
  {
    key: "articles",
    label: "Makaleler",
    description: "Yayınlanmış ve taslak makaleler.",
    sensitive: false,
    columns: [
      { key: "title", label: "Başlık", sortable: true },
      { key: "author", label: "Yazar" },
      { key: "published", label: "Yayında", sortable: true },
      { key: "tags", label: "Etiketler" },
      { key: "createdAt", label: "Tarih", sortable: true },
    ],
    async load(prisma, params) {
      const where: Prisma.ArticleWhereInput = params.query ? { title: contains(params.query) } : {};
      const orderBy = sortBy(
        params,
        { title: (d) => ({ title: d }), published: (d) => ({ publishedAt: d }), createdAt: (d) => ({ createdAt: d }) },
        { createdAt: "desc" },
      );
      const [rows, total] = await prisma.$transaction([
        prisma.article.findMany({ where, include: { author: true }, orderBy: orderBy as never, skip: params.skip, take: params.take }),
        prisma.article.count({ where }),
      ]);
      return {
        total,
        rows: rows.map((a) => ({
          id: a.id,
          title: a.title,
          author: fullName(a.author),
          published: a.publishedAt ? fmt(a.publishedAt) : "Taslak",
          tags: a.tags.join(", "),
          createdAt: fmt(a.createdAt),
        })),
      };
    },
  },
];

export function getDataset(key: AdminDatasetKey): DatasetDefinition {
  const dataset = DATASETS.find((d) => d.key === key);
  if (!dataset) throw new Error(`Bilinmeyen veri kümesi: ${key}`);
  return dataset;
}
