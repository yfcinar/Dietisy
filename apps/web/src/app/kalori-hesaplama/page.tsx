import type { Metadata } from "next";
import { CalorieCalculator } from "@/components/calculator/CalorieCalculator";

const TITLE = "Kalori Hesaplama: Günlük Kalori İhtiyacı, BMR ve Makro Hesaplayıcı";
const DESCRIPTION =
  "Yaş, boy, kilo ve hedefine göre günlük kalori ihtiyacını, bazal metabolizma hızını (BMR), makro dağılımını ve su ihtiyacını ücretsiz hesapla. Mifflin-St Jeor denklemiyle, adım adım ve kaynaklarıyla.";

export const metadata: Metadata = {
  title: "Kalori Hesaplama ve Günlük Kalori İhtiyacı",
  description: DESCRIPTION,
  alternates: { canonical: "/kalori-hesaplama" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: "/kalori-hesaplama", type: "website", locale: "tr_TR" },
};

const FAQ: Array<{ q: string; a: string }> = [
  {
    q: "Günlük kalori ihtiyacı nasıl hesaplanır?",
    a: "Önce vücudun dinlenirken harcadığı enerji olan bazal metabolizma hızı (BMR) hesaplanır, sonra bu değer aktivite düzeyine göre bir katsayıyla (1,2 ile 1,9 arası) çarpılarak günlük toplam enerji harcaması (TDEE) bulunur. Kilo vermek için bu değerden bir miktar eksik, kilo almak ya da kas kazanmak için biraz fazla enerji alınır.",
  },
  {
    q: "BMR nedir, TDEE ile farkı nedir?",
    a: "BMR, vücudun hiç hareket etmeden yalnızca yaşamsal işlevleri (nefes, dolaşım, hücre yenilenmesi) için harcadığı enerjidir. TDEE ise BMR'nin üstüne günlük hareketin, egzersizin ve yemeğin sindirilmesinin eklendiği toplam harcamadır. Kilonu korumak için TDEE kadar enerji almak gerekir.",
  },
  {
    q: "Hangi formülü kullanıyorsunuz?",
    a: "Bazal metabolizma için Mifflin-St Jeor denklemini (1990) kullanıyoruz. Amerikan Diyetetik Derneği'nin sistematik derlemesinde (Frankenfield, 2005) incelenen denklemler arasında ölçülen değeri en sık doğru tahmin eden denklem olarak öne çıktı. Aktivite katsayıları ise yaygın pratik kurallardır. Sonuç sayfasında her adımın kendi sayılarınla yazılmış hesabını ve ne kadar güvenilir olduğunu görebilirsin.",
  },
  {
    q: "Kilo vermek için günde kaç kalori almalıyım?",
    a: "Genel yaklaşım TDEE'den yaklaşık %15 eksik almaktır (en fazla 750 kcal açık). Hesaplayıcı ayrıca güvenli alt sınırları uygular: kadınlarda 1200, erkeklerde 1500 kcal ve BMR'nin altına inmemek. Haftada 0,25-1 kg arası bir kayıp çoğu insan için makul ve sürdürülebilirdir. Daha hızlı kayıp için diyetisyen gözetimi gerekir.",
  },
  {
    q: "Kas yapmak için kaç kalori ve protein gerekir?",
    a: "Kas kazanımında TDEE'nin yaklaşık %8'i kadar küçük bir fazlalık (en fazla 400 kcal) ve vücut ağırlığının kilogramı başına yaklaşık 1,8 g protein kullanıyoruz. Direnç antrenmanı yapanlarda 1,6 g/kg civarının üzerinde ek kas kazancı görülmediğini bildiren meta-analizler (Morton ve ark., 2018) vardır.",
  },
  {
    q: "Sonuçlar kesin mi?",
    a: "Hayır, bunlar bir başlangıç tahminidir. Metabolizma kişiden kişiye değişir. Hesaplanan kaloriyi 2-3 hafta uygulayıp kilo değişimini izlemek, beklenenden farklıysa hedefi buna göre ayarlamak gerekir. Hastalığı, alerjisi olanlar, hamileler, emzirenler ve 18 yaş altındakiler için sonuçlar yalnızca bilgi amaçlıdır; bir diyetisyene danışmak şarttır.",
  },
  {
    q: "Cinsiyet belirtmesem olur mu?",
    a: "Hesaplayıcıda kadın ve erkek formülleri ayrıdır. Şu an iki seçenek sunuyoruz. Profilini oluşturduğunda cinsiyet belirtmek istemezsen kadın ve erkek formüllerinin ortalaması kullanılır.",
  },
];

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: "Dietisy Kalori Hesaplayıcı",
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
    <div className="mx-auto max-w-3xl space-y-12 py-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header>
        <p className="eyebrow text-primary">Ücretsiz araç</p>
        <h1 className="mt-2 text-display-lg font-display font-extrabold tracking-tight text-foreground">
          Kalori hesaplama: günlük kalori ihtiyacını öğren
        </h1>
        <p className="mt-4 text-lg text-foreground/75">
          Yaşını, boyunu, kilonu ve hedefini gir; günlük kalori ihtiyacını, bazal metabolizma hızını (BMR), protein-karbonhidrat-yağ
          dağılımını ve su ihtiyacını hesaplayalım. Kayıt gerekmez, her adımı sayılarınla ve kaynağıyla birlikte göreceksin.
        </p>
      </header>

      <CalorieCalculator />

      <article className="prose-fs text-foreground/90">
        <h2 className="text-foreground">Günlük kalori ihtiyacı nasıl belirlenir?</h2>
        <p>
          Vücudun enerji ihtiyacı üç parçadan oluşur: yaşamsal işlevler için harcanan bazal metabolizma, günlük hareket ve egzersiz,
          bir de yediklerinin sindirilmesi için harcanan enerji. Hesaplayıcı önce bazal metabolizma hızını (BMR) Mifflin-St Jeor
          denklemiyle bulur, ardından aktivite düzeyine göre günlük toplam enerji harcamasına (TDEE) çevirir.
        </p>
        <h3 className="text-foreground">Mifflin-St Jeor denklemi</h3>
        <p>
          Erkekler için BMR = 10 × kilo (kg) + 6,25 × boy (cm) − 5 × yaş + 5. Kadınlar için son sabit −161'dir. Örneğin 30 yaşında,
          180 cm, 80 kg bir erkek için BMR 1.780 kcal olur. Orta aktifse (haftada 3-5 gün egzersiz) bu değer 1,55 ile çarpılır ve günlük
          harcama yaklaşık 2.760 kcal çıkar.
        </p>
        <h3 className="text-foreground">Hedefe göre kalori ayarı</h3>
        <ul>
          <li>Kilo vermek: TDEE'den yaklaşık %15 eksik, güvenli alt sınırların altına inmeden.</li>
          <li>Kilo korumak: TDEE kadar enerji.</li>
          <li>Kilo almak: TDEE'den yaklaşık %10 fazla.</li>
          <li>Kas kazanmak: TDEE'den yaklaşık %8 fazla ve yüksek protein.</li>
        </ul>
        <h3 className="text-foreground">Makro besinler</h3>
        <p>
          Protein hedefe göre vücut ağırlığının kilogramı başına 1,0 ile 1,8 g arasında belirlenir. Yağ enerjinin yaklaşık %28'i,
          karbonhidrat kalan kısımdır (günde en az 130 g). Lif için 1.000 kcal başına 14 g, su için EFSA'nın yeterli alım önerisi
          kullanılır.
        </p>
      </article>

      <section aria-labelledby="sss">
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
