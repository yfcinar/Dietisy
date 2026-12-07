// Geliştirme aracı: tüm e-posta şablonlarını tek bir sayfada üretir (`pnpm --filter @dietisy/api mail:preview`).
// Çıktı: apps/api/mail-preview.html (git'e girmez). Şablonları gönderim olmadan görsel kontrol için kullan.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  appointmentReminderEmail,
  contactNotificationEmail,
  dietPlanReadyEmail,
  passwordResetEmail,
  verificationEmail,
  welcomeEmail,
} from "./mail.templates";

const samples = [
  { title: "1 · E-posta doğrulama", mail: verificationEmail("https://dietisy.com/eposta-dogrula?token=ornek") },
  { title: "2 · Şifre sıfırlama", mail: passwordResetEmail("https://dietisy.com/sifre-sifirla?token=ornek") },
  { title: "3 · Hoş geldin (danışan)", mail: welcomeEmail({ firstName: "Yusuf", role: "CLIENT" }) },
  { title: "4 · Hoş geldin (diyetisyen)", mail: welcomeEmail({ firstName: "Ceren", role: "DIETITIAN" }) },
  {
    title: "5 · Yeni diyet planı",
    mail: dietPlanReadyEmail({
      clientFirstName: "Yusuf",
      dietitianName: "Dyt. Ceren Rodoplu",
      planTitle: "Kas kazanımı — 2800 kcal",
      targetCalories: 2800,
      startDate: "8 Aralık 2026",
    }),
  },
  {
    title: "6 · Randevu hatırlatma",
    mail: appointmentReminderEmail({
      firstName: "Yusuf",
      dietitianName: "Dyt. Eyüp Efehan Ardoğan",
      whenText: "Yarın, 14:00",
      kind: "ONLINE",
      meetingLink: "https://meet.example.com/dietisy",
    }),
  },
  {
    title: "7 · İletişim bildirimi (ekibe)",
    mail: contactNotificationEmail({
      name: "Ayşe Demir",
      email: "ayse@example.com",
      topic: "GENERAL",
      message: "Merhaba, diyetisyen olarak platforma katılmak istiyorum.\nNasıl başvurabilirim?",
    }),
  },
];

const page = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>Dietisy e-posta şablonları</title>
<style>body{font-family:Arial,sans-serif;background:#dfe7d8;margin:0;padding:24px}h2{margin:36px auto 10px;max-width:620px;color:#0f2a1d}.s{max-width:620px;margin:0 auto 6px;color:#555;font-size:13px}iframe{display:block;margin:0 auto;width:100%;max-width:640px;height:760px;border:0;background:#fff;border-radius:12px}</style></head><body>
<h1 style="text-align:center;color:#0f2a1d">Dietisy e-posta şablonları</h1>
${samples
  .map(
    (s) =>
      `<h2>${s.title}</h2><p class="s">Konu: ${s.mail.subject.replace(/</g, "&lt;")}</p><iframe srcdoc="${s.mail.html.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"></iframe>`,
  )
  .join("\n")}
</body></html>`;

const out = resolve(__dirname, "../../mail-preview.html");
writeFileSync(out, page);
console.log(`Önizleme yazıldı: ${out}`);
