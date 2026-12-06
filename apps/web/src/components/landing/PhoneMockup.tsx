import { Check, Droplets, Flame, Home, MessageCircle, NotebookPen, TrendingUp, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

// Uygulamanın "Günlüğüm" ekranının örnek verili telefon maketi (vitrin sayfaları için).
// Veriler tanıtım içindir; gerçek bir kullanıcıya ait değildir.
const MEALS = [
  { time: "08:30", name: "Kahvaltı", detail: "Yulaf ezmesi, yumurta", kcal: 350, done: true },
  { time: "13:00", name: "Öğle", detail: "Izgara tavuk, mercimek", kcal: 372, done: true },
  { time: "16:00", name: "Ara öğün", detail: "Elma, 10 badem", kcal: 194, done: false },
];

function WaterRing({ value, total }: { value: number; total: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - value / total);
  return (
    <div className="relative flex h-16 w-16 items-center justify-center">
      <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
        <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="7" className="stroke-sky-100" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="stroke-sky-500"
        />
      </svg>
      <Droplets className="absolute h-5 w-5 text-sky-500" />
    </div>
  );
}

export function PhoneMockup({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "relative w-[270px] rounded-[2.6rem] border-[7px] border-[#12201a] bg-[#12201a] shadow-2xl shadow-black/25",
        className,
      )}
    >
      {/* çentik */}
      <div className="absolute left-1/2 top-2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#12201a]" />
      <div className="relative overflow-hidden rounded-[2.1rem] bg-[#f4f5f0]">
        {/* durum çubuğu */}
        <div className="flex items-center justify-between px-5 pb-1 pt-3 text-[10px] font-semibold text-foreground">
          <span>9:41</span>
          <span>●●●</span>
        </div>

        <div className="space-y-3 px-4 pb-3 pt-2">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-primary">Günlüğüm</p>
            <p className="font-display text-xl font-bold leading-tight text-foreground">Bugün</p>
          </div>

          {/* özet kartı */}
          <div className="flex items-center justify-between rounded-2xl bg-white p-3 shadow-sm">
            <div>
              <p className="flex items-center gap-1 text-[10px] font-medium text-muted-foreground">
                <Flame className="h-3 w-3 text-orange-500" />
                Alınan enerji
              </p>
              <p className="font-display text-xl font-bold text-foreground">
                722 <span className="text-[10px] font-medium text-muted-foreground">/ 1600 kcal</span>
              </p>
              <div className="mt-1.5 h-1.5 w-28 overflow-hidden rounded-full bg-muted">
                <div className="h-full w-[45%] rounded-full bg-primary" />
              </div>
            </div>
            <WaterRing value={1.4} total={2} />
          </div>

          {/* öğünler */}
          <div className="space-y-2">
            {MEALS.map((meal) => (
              <div key={meal.name} className="flex items-center gap-2.5 rounded-xl bg-white p-2.5 shadow-sm">
                <span
                  className={cn(
                    "flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                    meal.done ? "bg-primary text-primary-foreground" : "border-2 border-dashed border-primary/40",
                  )}
                >
                  {meal.done && <Check className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[11px] font-semibold text-foreground">
                    {meal.name} <span className="font-normal text-muted-foreground">· {meal.time}</span>
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">{meal.detail}</p>
                </div>
                <span className="text-[10px] font-semibold text-foreground">{meal.kcal}</span>
              </div>
            ))}
          </div>

          {/* diyetisyen notu */}
          <div className="rounded-xl bg-sage p-2.5">
            <p className="text-[10px] font-semibold text-accent-foreground">Diyetisyen notu</p>
            <p className="text-[10px] leading-snug text-foreground/80">“Harika gidiyorsun, bu hafta suyu 2 litreye tamamlayalım.”</p>
          </div>
        </div>

        {/* alt sekme çubuğu */}
        <div className="flex items-center justify-around border-t bg-white px-2 py-2.5 text-muted-foreground">
          <Home className="h-4 w-4" />
          <NotebookPen className="h-4 w-4 text-primary" />
          <TrendingUp className="h-4 w-4" />
          <MessageCircle className="h-4 w-4" />
          <UserRound className="h-4 w-4" />
        </div>
      </div>
    </div>
  );
}
