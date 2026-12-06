import { CalendarClock, Send, TrendingUp, Users } from "lucide-react";

// Diyetisyen panelinin örnek verili maketi (vitrin için). Veriler tanıtım amaçlıdır.
const CLIENTS = [
  { name: "Elif Ş.", adherence: 86, goal: "Kilo verme" },
  { name: "Can Ö.", adherence: 72, goal: "Kas kazanımı" },
  { name: "Deniz A.", adherence: 58, goal: "Koruma" },
];

export function DietitianMock() {
  return (
    <div aria-hidden className="w-full max-w-md rounded-3xl bg-[#f4f5f0] p-4 text-foreground shadow-2xl shadow-black/30">
      <div className="mb-3 flex items-center justify-between">
        <p className="font-display text-lg font-bold">Danışanlarım</p>
        <span className="rounded-full bg-primary px-3 py-1 text-[11px] font-semibold text-primary-foreground">3 aktif</span>
      </div>

      <div className="mb-3 grid grid-cols-3 gap-2">
        {[
          { icon: Users, label: "Danışan", value: "3" },
          { icon: TrendingUp, label: "Ort. uyum", value: "%72" },
          { icon: CalendarClock, label: "Randevu", value: "2" },
        ].map((stat) => (
          <div key={stat.label} className="rounded-2xl bg-white p-3 shadow-sm">
            <stat.icon className="h-4 w-4 text-primary" />
            <p className="mt-1 font-display text-xl font-bold leading-none">{stat.value}</p>
            <p className="text-[10px] text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        {CLIENTS.map((client) => (
          <div key={client.name} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-sage text-sm font-bold text-accent-foreground">
              {client.name[0]}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{client.name}</p>
              <p className="text-[11px] text-muted-foreground">{client.goal}</p>
            </div>
            <div className="w-24">
              <div className="mb-1 flex justify-between text-[10px] font-semibold">
                <span className="text-muted-foreground">Uyum</span>
                <span>%{client.adherence}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-primary" style={{ width: `${client.adherence}%` }} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-between rounded-2xl bg-forest p-3 text-forest-foreground">
        <div>
          <p className="text-xs font-semibold">Elif için yeni plan hazır</p>
          <p className="text-[10px] text-forest-foreground/70">7 gün · 1600 kcal</p>
        </div>
        <span className="flex items-center gap-1.5 rounded-full bg-lime px-3 py-1.5 text-[11px] font-bold text-forest">
          <Send className="h-3 w-3" />
          Danışana gönder
        </span>
      </div>
    </div>
  );
}
