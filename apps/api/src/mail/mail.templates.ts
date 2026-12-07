import type { MailMessage } from "./mail.provider";
import { SITE_URL, button, escapeHtml, heading, infoBox, paragraph, renderEmail, smallNote, steps } from "./mail.layout";

type Template = Omit<MailMessage, "to">;

const IGNORE_NOTE = "Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin, hesabında hiçbir şey değişmez.";

export function verificationEmail(link: string): Template {
  return {
    subject: "Dietisy — E-posta adresini doğrula",
    text: `E-posta adresini doğrulamak için bu bağlantıya tıkla: ${link}\n\nBağlantı 24 saat geçerlidir.\n${IGNORE_NOTE}`,
    html: renderEmail({
      preheader: "Hesabını etkinleştirmek için e-posta adresini doğrula.",
      reason: "Bu e-postayı Dietisy'de bu adresle hesap açıldığı için aldın.",
      bodyHtml:
        heading("E-posta adresini doğrula") +
        paragraph("Dietisy'ye hoş geldin! Hesabını etkinleştirmek için e-posta adresini doğrulaman yeterli.") +
        button("E-postamı doğrula", link) +
        smallNote("Bağlantı <b>24 saat</b> geçerlidir. " + IGNORE_NOTE) +
        smallNote(`Düğme çalışmazsa bu adresi tarayıcına yapıştır:<br><span style="word-break:break-all;">${escapeHtml(link)}</span>`),
    }),
  };
}

export function passwordResetEmail(link: string): Template {
  return {
    subject: "Dietisy — Şifre sıfırlama",
    text: `Şifreni sıfırlamak için bu bağlantıya tıkla: ${link}\n\nBağlantı 60 dakika geçerlidir.\n${IGNORE_NOTE}`,
    html: renderEmail({
      preheader: "Şifreni sıfırlamak için bağlantı 60 dakika geçerli.",
      reason: "Bu e-postayı hesabın için şifre sıfırlama istendiği için aldın.",
      bodyHtml:
        heading("Şifreni sıfırla") +
        paragraph("Hesabın için şifre sıfırlama isteği aldık. Yeni bir şifre belirlemek için aşağıdaki düğmeye tıkla.") +
        button("Yeni şifre belirle", link) +
        smallNote("Bağlantı <b>60 dakika</b> geçerlidir ve yalnızca bir kez kullanılabilir. " + IGNORE_NOTE) +
        smallNote(`Düğme çalışmazsa bu adresi tarayıcına yapıştır:<br><span style="word-break:break-all;">${escapeHtml(link)}</span>`),
    }),
  };
}

// Hesap doğrulandıktan sonra gönderilir (rolüne göre ilk adımlar). Henüz bir olaya bağlı değil.
export function welcomeEmail(input: { firstName: string; role: "CLIENT" | "DIETITIAN" }): Template {
  const isDietitian = input.role === "DIETITIAN";
  const items = isDietitian
    ? [
        "<b>Profilini tamamla:</b> ünvanın, uzmanlık alanların ve kısa bir tanıtım yazın.",
        "<b>Belgelerini yükle:</b> onay ekibimiz bilgilerini kontrol eder, onaylanınca listelenirsin.",
        "<b>Diyet yazmaya başla:</b> danışanın olmasa da tabloda plan hazırlayıp kütüphanene kaydedebilirsin.",
      ]
    : [
        "<b>Profilini tamamla:</b> boy, kilo ve hedefin kalori ve makro tahminini kişiselleştirir.",
        "<b>Diyetisyenini seç:</b> onaylı diyetisyenlerin profillerine göz at, sana uygun olanla çalış.",
        "<b>Günlüğünü tut:</b> öğünlerini, suyunu ve kilonu işaretle, diyetisyenin ilerlemeni görsün.",
      ];
  return {
    subject: `Dietisy'ye hoş geldin, ${input.firstName}`,
    text: `Hoş geldin ${input.firstName}! Hesabın hazır. İlk adımlar için: ${SITE_URL}`,
    html: renderEmail({
      preheader: "Hesabın hazır. İşte ilk üç adım.",
      reason: "Bu e-postayı Dietisy hesabını doğruladığın için aldın.",
      bodyHtml:
        heading(`Hoş geldin, ${input.firstName}`) +
        paragraph("Hesabın hazır. Başlamak için üç adım yeterli:") +
        steps(items) +
        button(isDietitian ? "Profilimi tamamla" : "Panele git", `${SITE_URL}/giris`) +
        smallNote("Takıldığın bir yer olursa bu e-postayı yanıtlaman yeterli, ekibimiz yardımcı olur."),
    }),
  };
}

// Diyetisyen planı danışana gönderince. Henüz bir olaya bağlı değil.
export function dietPlanReadyEmail(input: {
  clientFirstName: string;
  dietitianName: string;
  planTitle: string;
  targetCalories: number | null;
  startDate: string;
}): Template {
  const rows: Array<[string, string]> = [
    ["Diyetisyenin", input.dietitianName],
    ["Plan", input.planTitle],
    ["Başlangıç", input.startDate],
  ];
  if (input.targetCalories) rows.push(["Günlük hedef", `${input.targetCalories} kcal`]);
  return {
    subject: "Yeni diyet planın hazır",
    text: `${input.dietitianName} sana yeni bir diyet planı gönderdi: ${input.planTitle}. Planı görmek için: ${SITE_URL}/danisan/plan`,
    html: renderEmail({
      preheader: `${input.dietitianName} sana yeni bir plan gönderdi.`,
      reason: "Bu e-postayı diyetisyenin sana plan gönderdiği için aldın.",
      bodyHtml:
        heading("Yeni diyet planın hazır") +
        paragraph(`Merhaba ${escapeHtml(input.clientFirstName)}, <b>${escapeHtml(input.dietitianName)}</b> senin için yeni bir plan hazırladı.`) +
        infoBox(rows) +
        button("Planımı gör", `${SITE_URL}/danisan/plan`) +
        smallNote("Plandaki öğünleri günlüğünde işaretleyebilir, sorularını diyetisyenine mesajla iletebilirsin."),
    }),
  };
}

// Randevudan bir gün önce. Henüz bir olaya bağlı değil.
export function appointmentReminderEmail(input: {
  firstName: string;
  dietitianName: string;
  whenText: string;
  kind: "ONLINE" | "YÜZ YÜZE";
  meetingLink?: string;
  // "Randevularım" düğmesinin gideceği sayfa (danışan ve diyetisyen için farklıdır).
  appointmentsPath?: string;
}): Template {
  const rows: Array<[string, string]> = [
    ["Ne zaman", input.whenText],
    ["Kiminle", input.dietitianName],
    ["Şekil", input.kind === "ONLINE" ? "Online görüşme" : "Yüz yüze"],
  ];
  return {
    subject: `Randevu hatırlatma — ${input.whenText}`,
    text: `Yarın randevun var: ${input.whenText}, ${input.dietitianName}.${input.meetingLink ? ` Bağlantı: ${input.meetingLink}` : ""}`,
    html: renderEmail({
      preheader: `${input.whenText} · ${input.dietitianName}`,
      reason: "Bu e-postayı yaklaşan bir randevun olduğu için aldın.",
      bodyHtml:
        heading("Randevun yaklaşıyor") +
        paragraph(`Merhaba ${escapeHtml(input.firstName)}, yaklaşan randevunu hatırlatmak isteriz.`) +
        infoBox(rows) +
        (input.meetingLink ? button("Görüşmeye katıl", input.meetingLink) : button("Randevularım", `${SITE_URL}${input.appointmentsPath ?? "/danisan/randevular"}`)) +
        smallNote("Katılamayacaksan randevunu panelinden iptal edebilir ya da diyetisyenine mesaj yazabilirsin."),
    }),
  };
}

// İletişim formundan yeni mesaj geldiğinde ekibe gider. Kullanıcı girdisi HTML'de kaçırılır.
export function contactNotificationEmail(input: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): Template {
  return {
    subject: `Dietisy iletişim formu — ${input.name}`,
    replyTo: input.email,
    text: `Yeni iletişim mesajı\n\nAd: ${input.name}\nE-posta: ${input.email}\nKonu: ${input.topic}\n\n${input.message}`,
    html: renderEmail({
      preheader: `${input.name}: ${input.message.slice(0, 90)}`,
      reason: "Bu e-posta iletişim formundan otomatik gönderildi. Yanıtla dediğinde cevabın gönderene gider.",
      bodyHtml:
        heading("Yeni iletişim mesajı") +
        infoBox([
          ["Ad", input.name],
          ["E-posta", input.email],
          ["Konu", input.topic],
        ]) +
        `<div style="margin:0 0 20px;padding:16px 18px;border-left:4px solid #bef264;background:#f7faf3;border-radius:0 12px 12px 0;font-size:15px;line-height:1.65;color:#2b3a30;white-space:pre-wrap;">${escapeHtml(input.message)}</div>`,
    }),
  };
}
