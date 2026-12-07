import type { MailMessage } from "./mail.provider";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// İletişim formundan yeni mesaj geldiğinde ekibe gider. Kullanıcı girdisi HTML'de kaçırılır.
export function contactNotificationEmail(input: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): Omit<MailMessage, "to"> {
  return {
    subject: `Dietisy iletişim formu — ${input.name}`,
    replyTo: input.email,
    text: `Yeni iletişim mesajı

Ad: ${input.name}
E-posta: ${input.email}
Konu: ${input.topic}

${input.message}`,
    html: `<p><b>Yeni iletişim mesajı</b></p><p>Ad: ${escapeHtml(input.name)}<br>E-posta: ${escapeHtml(input.email)}<br>Konu: ${escapeHtml(input.topic)}</p><p style="white-space:pre-wrap">${escapeHtml(input.message)}</p>`,
  };
}

export function passwordResetEmail(link: string): Omit<MailMessage, "to"> {
  return {
    subject: "Dietisy — Şifre Sıfırlama",
    text: `Şifreni sıfırlamak için bu bağlantıya tıkla: ${link}\n\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin. Bağlantı 60 dakika içinde geçerliliğini yitirir.`,
    html: `<p>Şifreni sıfırlamak için <a href="${link}">buraya tıkla</a>.</p><p>Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin. Bağlantı 60 dakika içinde geçerliliğini yitirir.</p>`,
  };
}

export function verificationEmail(link: string): Omit<MailMessage, "to"> {
  return {
    subject: "Dietisy — E-posta Adresini Doğrula",
    text: `E-posta adresini doğrulamak için bu bağlantıya tıkla: ${link}\n\nBağlantı 24 saat içinde geçerliliğini yitirir.`,
    html: `<p>E-posta adresini doğrulamak için <a href="${link}">buraya tıkla</a>.</p><p>Bağlantı 24 saat içinde geçerliliğini yitirir.</p>`,
  };
}
