# Dietisy — Güncel Durum (Kasım 2026)

> Bu belge, diğer `.md` dosyalarından (CLAUDE, BACKEND, WEB, MOBIL, DATABASE, ROADMAP) **daha günceldir**.
> Çelişki varsa bu belge geçerlidir. Eski belgeler tasarım niyetini anlatır; burada gerçekte ne olduğu yazılıdır.

## Ekspertiz sonrası (26 Aralık 2026)

Yapılanlar: telefonda açılır menü; gerçek ödeme gelene kadar canlıda satın alma kapalı
(`apps/web/src/lib/features.ts`); güvenlik başlıkları (`deploy/Caddyfile`); konteyner log sınırı; yedek betiği
`postgres:16` imajını kullanıyor; şifre sıfırlama ve doğrulama uçlarında hız sınırı (`auth.router.ts`).

Açık kalanlar: KVKK/koşullar metinlerindeki boş alanlar ve hukuki inceleme; yüklenen dosyalara erişim denetimi;
sunucu dışı yedek; site izleme; sunucu paket güncellemeleri ve yeniden başlatma; Next.js 15 ve multer
güncellemesi; gerçek ödeme sağlayıcısı; telefonda diyet tablosu; sayfa başlıkları ve paylaşım önizlemesi.

## Marka: Dietisy (dietisy.com)

Ürün adı **Dietisy**; alan adı `dietisy.com` (global açılım düşünülüyor). Kodda, paket kapsamında
(`@dietisy/*`), belgelerde, Docker/DB adında (`dietisy`) ve demo hesaplarda (`*@dietisy.com`) eski ad kalmadı. Yalnızca yerel klasör adı
eski kalabilir. Canlıya alırken: alan adını sunucuya bağla, `WEB_APP_URL`, `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL` ve `MAIL_FROM`
değerlerini `dietisy.com` ile güncelle, e-posta için alan adı doğrulaması (SPF/DKIM) yap.

## Karar: web öncelikli

Önce web ürünü olgunlaşır. `apps/mobile` dondurulmuştur (silinmedi, derleniyor, bakım yapılmıyor). Tüm iş mantığı
API'dedir; web yalnızca arayüzdür. Mobil ve masaüstü sonradan aynı API'yi kullanır.

## Belgelerdeki bilinen eskimeler

- `db/`, `backend/`, `web/`, `mobil/` klasörleri **yoktur**; ilgili belgeler kök dizindedir.
- ROADMAP'teki "e-posta yok / deployment yok / rate limit yok" maddeleri artık yapılmıştır.
- README'deki test sayısı eskidir (güncel: shared 125 + api 348).

## Bu dönemde eklenenler

| Alan | Ne yapıldı | Nerede |
|---|---|---|
| Güvenlik | Seed production'da çalışmaz (`SEED_DEMO=true` gerekir), gerçek admin için `pnpm db:create-admin` | `packages/db/seed` |
| Güvenlik | Mock ödeme simülasyonu production'da kapalı (`ALLOW_MOCK_PAYMENTS`), yer tutucu secret'lar production'da reddedilir | `apps/api/src/config`, `payments` |
| Güvenlik | Webhook imzası ham gövdeyle doğrulanır | `payments.controller.ts` |
| Güvenlik | Refresh token rotasyonu, sunucu tarafı iptal, çalıntı tespiti (`RefreshToken`) | `apps/api/src/auth` |
| Güvenlik | Yükleme: önce yetki, içerik (magic number) doğrulaması, uzantı türden gelir | `apps/api/src/uploads` |
| Takip | Danışan günü: yedim/kısmen/yemedim, plan dışı besin, su; diyetisyen görünümü, uyum %, yorum | `apps/api/src/tracking`, `/danisan/gunluk` |
| Diyet | Taslak → "Danışana Gönder" (ACTIVE), danışan taslağı göremez, "Diyetlerim" | `diet-plans`, `/danisan/plan` |
| Paket | Paket içinde seans hakkı, online / yüz yüze / ikisi, kalan seans, geçerlilik | `appointments`, `packages` |
| Kayıt | Detaylı danışan profili (meslek, hobi, spor, alerji, kilo, şehir, bütçe...), iki adımlı kayıt | `/kayit`, `ClientDetailsForm` |
| KVKK | Aydınlatma + koşullar + sağlık verisi açık rızası, sürümlü `ConsentRecord` | `auth.register`, `/kvkk-aydinlatma` |
| KVKK | Hesap silme: parola + "SİL" onayı, 30 gün bekleme (giriş serbest, vazgeçilebilir), sonra anonimleştirme (kimlik, sağlık/takip verisi, fotoğraflar silinir; plan/mesaj/randevu diyetisyende kimliksiz kalır; sipariş/ödeme ve rıza kayıtları kalır). Diyetisyen: aktif danışan, gelecek randevu veya kalan seans varsa engellenir | `apps/api/src/account`, `AccountPrivacyCard.tsx` |
| KVKK | Veri indirme (JSON, `account.exportData`) ve sağlık verisi erişim kaydı: diyetisyen okumaları (takip, ilerleme, plan) `DataAccessLog`'a yazılır (10 dk tekrar bastırılır, 2 yıl saklanır), danışan "Verilerime kim baktı?" sayfasından görür | `access-log`, `/danisan/erisim-kayitlari` |
| Danışan | `/referans-degerleri` danışan için kişiye özel: profil + son kilo ölçümünden tahmini enerji (Mifflin-St Jeor × aktivite, hedefe göre %15 açık/%10 fazla), makro, lif, su, sodyum/şeker/doymuş yağ sınırları, BMI, hedef kiloya süre; eksik veride varsayım ve uyarı gösterir. Diğer roller genel tabloyu görür. Saf fonksiyon, klinik karar değildir | `clients/personal-estimate.ts`, `clients.personalEstimate`, `PersonalEstimateView.tsx` |
| Danışan | Referans sayfası 3 adımlı akış: 1) bilgilerin (eksikler sayfada toplanır, kilo bugünün ölçümü olarak kaydedilir) 2) "kilo vermek mi, almak mı?" (BMI'ye dayalı gerekçeli öneri + her seçeneğin kalori/haftalık değişim önizlemesi) 3) sonuçlar + adım adım hesap dökümü. Her adımın kanıt düzeyi açık: Doğrulanmış denklem (BMR: Mifflin-St Jeor) / Kılavuz (protein, yağ, lif, su-EFSA, DSÖ sınırları, BMI) / Pratik kural (aktivite katsayısı, kalori açığı yüzdesi, 7700 kcal/kg süre tahmini). Su: kiloya bağlı kural yerine EFSA yeterli alım. En az 14 yaş | `personal-estimate.ts`, `EstimateProfileStep/GoalStep/Steps.tsx` |
| Arayüz | Ortak tasarım dili iç sayfalara taşındı: ikonlu menü (Navbar/DashboardNav), `PageHeader` bandı (tüm sayfa başlıkları), paneller için `WelcomeBanner` + `StatTile` + `QuickActionGrid`, kartlı diyetisyen/danışan/makale listeleri, zengin alt bilgi, boş durum bileşeni. Seed'e 3 demo makale (DSÖ/EFSA/IOM kaynaklı) ve 3 akış paylaşımı eklendi | `components/layout`, `components/dashboard` |
| Arayüz | Tipografi: Bricolage Grotesque optik boyut ekseni (büyük başlıklar daha ince), akıcı başlık ölçeği (`text-display-xl/lg/md`), `.eyebrow` etiketi, `.accent-serif` italik vurgu, dengeli satır kırma (`text-wrap: balance/pretty`), sayılarda tabular hizalama, uzun metin için `.prose-fs` | `globals.css`, `layout.tsx` |
| İletişim | `/iletisim` sayfası ve çalışan form: mesajlar `ContactMessage` tablosuna yazılır (bal küpü alanı + IP başına saatte 5 mesaj sınırı + KVKK onayı), yönetici `/admin/iletisim` sayfasından görür ve "çözüldü" işaretler; çözülmüş mesajlar 1 yıl sonra günlük işle silinir. Gösterilen iletişim bilgileri `NEXT_PUBLIC_CONTACT_*` ortam değişkenlerinden gelir (boşsa gösterilmez). Not: yeni mesaj için e-posta bildirimi yok (e-posta altyapısı kurulu değil), yöneticinin sayfaya bakması gerekir | `apps/api/src/contact`, `app/iletisim` |
| KVKK | Günlük saklama işi (BullMQ, 03:30): süresi dolan hesapları anonimleştirir, eski erişim kayıtlarını siler. Elle: `pnpm db:purge-deleted [--dry-run]` | `account/retention.job.ts` |
| Besin | USDA SR Legacy: 2.469 temel gıda (toplam 2.586) | `pnpm db:import-usda` |
| Eşleştirme | Danışana özel diyetisyen sıralaması, şeffaf puan + gerekçe | `dietitians/ranking.ts`, `/diyetisyenler` |
| Vitrin | Danışan değişimi, açık izinle (varsayılan anonim, fotoğrafsız) | `apps/api/src/showcase` |
| Diyet yazma | Danışansız diyet: `DietPlan.clientId` isteğe bağlı (serbest plan). `/diyetisyen/diyetler` merkezinden yeni diyet, "Plan kütüphanem" ve şablonlar; plan danışana atanınca (`dietPlans.assignToClient`) danışan için ayrı taslak kopya oluşur, serbest plan kütüphanede kalır, danışansız plan gönderilemez. Tablo (Excel) düzeni: gün sekmeleri + özet sekmesi, öğün başlık satırında saat/not, miktar ve birim hücreleri satır içi düzenlenir (Enter sonraki hücreye geçer), besin ekleme satırı (yaz + Enter), gün toplamı ve hedef sapması, makro dağılım çubuğu, plan başlığı/hedef kalori satır içi (`dietPlans.update`) | `diet-plans`, `PlanSheet.tsx`, `SheetParts.tsx`, `/diyetisyen/diyetler` |
| Diyet yazma | Besin miktarı düzenle/sil, öğün/gün sil, gün kopyala (silme yalnızca taslakta: gönderilmiş planda silmek danışan günlüğünü silerdi), hedefe göre kalori sapması | `diet-plans`, `MealItemRow.tsx` |
| Diyet yazma | Öğün saati ve danışana not (danışan Diyetlerim'de görür) | `DietPlanMeal.note`, `MealMetaEditor.tsx` |
| Diyet yazma | Şablonlar: plan yapısı JSON anlık görüntü, şablondan danışan için yeni taslak (silinmiş besinler atlanır) | `DietPlanTemplate`, `TemplatePicker.tsx` |
| Diyet yazma | Sık kullanılan besin kısayolları, Enter ile ilk sonucu seç/ekle; besin aramasında tam eşleşme ve kısa isim önde | `frequentFoods`, `MealItemAdder.tsx`, `foods.service.ts` |

## Sıralama algoritması (özet)

`apps/api/src/dietitians/ranking.ts`. Puan 0-100: uzmanlık %35, konum/görüşme türü %20, bütçe %15, kalite %20
(Bayes ortalaması: 1 yorumlu 5.0, çok yorumlu 4.8'i geçemez), deneyim %10. Eksik veri nötr sayılır. **Komisyon,
ödeme veya reklam sıralamaya girmez** (bunu bozan bir değişiklik testte yakalanır). Yalnızca onaylı (VERIFIED)
diyetisyenler önerilir.

## Besin verisi

```bash
# 1) https://fdc.nal.usda.gov/download-datasets -> "SR Legacy" CSV zip'ini indirip açın (kamu malı, CC0)
# 2) önizleme (veritabanına yazmaz):
USDA_DIR=<açılan klasör> pnpm db:import-usda -- --dry-run
# 3) içe aktar (tekrar çalıştırmak güvenlidir, çoğaltmaz):
USDA_DIR=<açılan klasör> pnpm db:import-usda
```

Türkçe isimler sözlükle otomatik çevrilmiştir (kapsam ~%95); özgün İngilizce ad `nameEn`'dedir ve aramada kullanılır.
**TürKomp eklenmedi**: resmi bir veri tabanıdır, kullanım için lisans/yazılı izin gerekebilir. Mimari
(`FoodSource`) yeni kaynağa hazırdır. **FatSecret** (barkod) eklenmedi: ücretsiz paketin kullanım/saklama koşulları
ve Türkiye kapsamı doğrulanmadan bağlanmamalı; API anahtarı gerektirir.

## Açık işler ve riskler

1. **KVKK metinleri taslaktır** (`/kvkk-aydinlatma`, `/kullanim-kosullari`): hukukçu incelemesi, VERBİS ve gerçek
   şirket bilgileri şart. Hesap silme, veri indirme ve erişim kaydı kodda **vardır** (aşağıdaki tabloya bakın);
   ancak şu hukuki sorular açıktır: diyetisyende "anonim" kalan plan/mesaj içeriği gerçekten anonim sayılır mı,
   sağlık kayıtlarının ve sipariş/ödeme kayıtlarının yasal saklama süreleri, VERBİS.
2. **Ödeme hâlâ mock**; canlıda ödeme kapalıdır. Gerçek sağlayıcı (iyzico/PayTR) için önce plan (CLAUDE.md kural 5).
3. **Dosyalar yerel diske** yazılıyor (Render'da geçici). Gerçek kullanıcı öncesi R2/S3 şart.
4. **`dietitians.search` onaysız diyetisyenleri de listeler** (öneriler listelemez). Davranış bilerek mi seçildi,
   karar verilmeli.
5. Randevu seans hakkı kontrolü iki eşzamanlı istekte hakkı aşabilir (veritabanı kilidi yok); düşük risk.
6. Mobil uygulama dondurulmuş: yeni özelliklerin (takip, vitrin, sıralama, detaylı kayıt) mobil ekranı yok.
7. Canlıya çıkmadan: CI/CD, Sentry, yedekleme, e-posta (Resend anahtarı) hâlâ yok.
8. Besin Türkçe çevirileri otomatiktir; admin panelinden elle düzeltilmeli.

## Sık komutlar

```bash
docker compose up -d                 # Postgres + Redis
pnpm db:generate && pnpm db:migrate  # (DATABASE_URL ortamda olmalı; kökteki .env Prisma CLI'ye otomatik geçmez)
pnpm db:seed                         # demo veri (yalnızca geliştirme)
pnpm dev:api    # http://localhost:4000
pnpm dev:web    # http://localhost:3000
pnpm typecheck && pnpm test
```

Windows notu: `pnpm` yerine `corepack pnpm` kullanılabilir (yönetici yetkisi gerekmez). Giriş hız sınırı
(15 dk'da 10 deneme) yerelde test ederken takılırsa: `docker compose exec redis redis-cli DEL "ratelimit:auth.login:::1"`.

Demo hesaplar (şifre `Demo1234`): `ayse.yilmaz@dietisy.com` (diyetisyen), `elif.sahin@example.com` (danışan,
aktif planı ve takip verisi var), `can.ozturk@example.com`, `deniz.aydin@example.com`, `mehmet.demir@dietisy.com`.
