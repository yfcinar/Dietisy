import type { Metadata } from "next";
import { BmrCalculator } from "@/components/calculator/BmrCalculator";

const TITLE = "BMH Hesaplama: Bazal Metabolizma Hızı, Günlük Kalori İhtiyacı ve İdeal Kilo";
const DESCRIPTION =
  "Yaş, boy, kilo ve fiziksel aktivite katsayına göre bazal metabolizma hızını (BMH) beş formülle (WHO, WHO-Pratik, Harris-Benedict, Schofield, Mifflin) aynı anda hesapla. BKİ, ideal kilo ve günlük kalori ihtiyacını ücretsiz öğren.";

export const metadata: Metadata = {
  title: "BMH Hesaplama ve Günlük Kalori İhtiyacı",
  description: DESCRIPTION,
  alternates: { canonical: "/kalori-hesaplama" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/kalori-hesaplama", type: "website", locale: "tr_TR" },
};

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: "BMH (bazal metabolizma hızı) nedir?",
    a: "BMH, vücudun tamamen dinlenme hâlinde (nefes alma, dolaşım, hücre yenilenmesi gibi yaşamsal işlevler için) harcadığı enerjidir. Günlük toplam enerji ihtiyacının çoğunu oluşturur. Hareket, egzersiz ve yemeğin sindirilmesi bunun üzerine eklenir.",
  },
  {
    q: "FA (fiziksel aktivite) katsayısı nedir, hangisini seçmeliyim?",
    a: "FA katsayısı, BMH'yi günlük toplam enerji harcamasına çeviren çarpandır. 1,0 yalnızca bazal metabolizmadır. Genel olarak 1,2 hareketsiz (masa başı), 1,375 hafif aktif (haftada 1-3 gün egzersiz), 1,55 orta aktif (haftada 3-5 gün), 1,725 aktif (haftada 6-7 gün) ve 1,9 çok aktif (günde iki antrenman ya da ağır fiziksel iş) için kullanılır. Emin değilsen bir alt seviyeyi seç; çoğu insan hareketini fazla tahmin eder.",
  },
  {
    q: "Neden beş farklı formül var? Hangisini kullanmalıyım?",
    a: "Her formül farklı bir veri setinden geliştirildi, bu yüzden sonuçlar birkaç yüz kcal farklı çıkabilir. Mifflin-St Jeor denklemi, sistematik derlemelerde ölçülen değeri en sık doğru tahmin eden denklem olarak öne çıkar. Pratikte beş sonucun ortalaması ve aralığı daha dengeli bir fikir verir. Yine de hepsi tahmindir, bireyde %10-20 sapma olabilir.",
  },
  {
    q: "İdeal ağırlık nasıl hesaplanıyor?",
    a: "İdeal ağırlığı, Dünya Sağlık Örgütü'nün normal BKİ aralığının (18,5-24,9) orta noktası olan 21,7 BKİ'ye göre hesaplıyoruz. Aralığın tamamı da sonuçta görünür. BKİ kas kütlesini ayırt etmediği için çok kaslı kişilerde yanıltıcı olabilir.",
  },
  {
    q: "Kilo vermek için günde kaç kalori almalıyım?",
    a: "Önce günlük toplam harcamanı (BMH × FA) öğren. Kilo vermek için bu değerden orta düzeyde (yaklaşık %15-20) bir açık yaygın olarak uygulanır; ama güvenli alt sınırların (kadında 1200, erkekte 1500 kcal ve BMH'nin altına inmemek) altına inilmemeli. Haftada 0,25-1 kg kayıp çoğu kişi için makul ve sürdürülebilirdir. Kişiye özel hedef için ücretsiz kaydolup profilini doldurabilirsin.",
  },
  {
    q: "Sonuçlar kesin mi?",
    a: "Hayır, bunlar başlangıç tahminleridir. Metabolizma kişiden kişiye değişir. Hesaplanan kaloriyi 2-3 hafta uygulayıp kilo değişimini izlemek ve beklenenden farklıysa hedefi ayarlamak gerekir. Hastalığı olanlar, hamileler, emzirenler ve 18 yaş altındakiler için sonuçlar yalnızca bilgi amaçlıdır; bir diyetisyene danışmak şarttır.",
  },
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Dietisy BMH Hesaplayıcı",
    url: "https://dietisy.com/kalori-hesaplama",
    applicationCategory: "HealthApplication",
    operatingSystem: "Web",
    inLanguage: "tr",
    description: DESCRIPTION,
    offers: { "@type": "Offer", price: "0", priceCurrency: "TRY" },
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  },
];

export default function KaloriHesaplamaPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-12 py-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="max-w-3xl">
        <p className="eyebrow text-primary">Ücretsiz araç</p>
        <h1 className="mt-2 text-display-lg font-display font-extrabold tracking-tight text-foreground">
          BMH hesaplama: bazal metabolizma ve günlük kalori ihtiyacı
        </h1>
        <p className="mt-4 text-lg text-foreground/75">
          Yaşını, boyunu, kilonu ve fiziksel aktivite katsayını gir; bazal metabolizma hızını beş farklı formülle aynı anda gör.
          BKİ ve ideal kilon da hesaplanır. Kayıt gerekmez.
        </p>
      </header>

      <BmrCalculator />

      <article className="prose-fs mx-auto text-foreground/90">
        <h2 className="text-foreground">Bazal metabolizma nasıl hesaplanır?</h2>
        <p>
          Bu hesaplayıcı beş yaygın denklemi yan yana gösterir ve her birini fiziksel aktivite (FA) katsayınla çarpar. Sonuçta
          hem tek tek değerleri hem de ortalamayı görürsün.
        </p>
        <ul>
          <li>
            <b>WHO (FAO/WHO/UNU, 1985):</b> yaş ve cinsiyete göre kilo denklemi. Örneğin 18-30 yaş erkekte 15,3 × kilo + 679 kcal.
          </li>
          <li>
            <b>WHO-Pratik:</b> kaba kural; erkekte saatte 1, kadında 0,9 kcal/kg (günde 24 ve 21,6 kcal/kg).
          </li>
          <li>
            <b>Harris-Benedict (1919):</b> kilo, boy ve yaşı kullanan klasik denklem; yeniden değerlendirilmiş katsayılarla.
          </li>
          <li>
            <b>Schofield (1985):</b> yaş-cinsiyet bantlarına göre MJ/gün denklemi, kcal'e çevrilir (1 MJ = 239 kcal).
          </li>
          <li>
            <b>Mifflin-St Jeor (1990):</b> 10 × kilo + 6,25 × boy − 5 × yaş, erkekte + 5, kadında − 161.
          </li>
        </ul>
        <h3 className="text-foreground">BKİ ve ideal kilo</h3>
        <p>
          Vücut kitle indeksi kilonun boyun karesine bölümüdür. DSÖ sınıflarına göre 18,5'in altı zayıf, 18,5-24,9 normal, 25-29,9
          kilolu, 30 ve üzeri obezdir. İdeal ağırlık, normal aralığın orta noktasına (BKİ 21,7) göre hesaplanır.
        </p>
        <h3 className="text-foreground">Günlük kalori ihtiyacı</h3>
        <p>
          Günlük toplam enerji harcaması, BMH × FA katsayısıdır. Kilonu korumak için yaklaşık bu kadar enerji alman gerekir. Kilo
          vermek ya da almak için bu değerden bir miktar eksik ya da fazla alınır; kişiye özel hedef için ücretsiz kaydolup
          profilini doldurabilirsin.
        </p>
      </article>

      <section aria-labelledby="sss" className="mx-auto max-w-3xl">
        <h2 id="sss" className="text-2xl font-bold text-foreground">
          Sık sorulan sorular
        </h2>
        <div className="mt-4 divide-y rounded-3xl border bg-card">
          {FAQ.map((item) => (
            <details key={item.q} className="group p-5">
              <summary className="cursor-pointer list-none font-semibold text-foreground marker:hidden">{item.q}</summary>
              <p className="mt-3 text-foreground/75">{item.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
