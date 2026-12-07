// Dietisy e-posta tasarım sistemi: tablo tabanlı, satır içi CSS (Gmail/Outlook/Apple Mail uyumlu).
// Marka renkleri siteyle aynı: orman yeşili başlık, limon vurgu, yeşil düğme.

const COLORS = {
  forest: "#0f2a1d",
  primary: "#15803d",
  lime: "#bef264",
  page: "#f1f6ec",
  card: "#ffffff",
  text: "#2b3a30",
  muted: "#6b7a6f",
  line: "#e3ebdd",
  sage: "#eaf3e2",
};

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const SITE_URL = "https://dietisy.com";

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function paragraph(html: string): string {
  return `<p style="margin:0 0 16px;font-size:16px;line-height:1.65;color:${COLORS.text};">${html}</p>`;
}

export function heading(text: string): string {
  return `<h1 style="margin:0 0 14px;font-size:26px;line-height:1.2;font-weight:800;letter-spacing:-0.5px;color:${COLORS.forest};">${escapeHtml(text)}</h1>`;
}

export function button(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 22px;"><tr><td align="center" bgcolor="${COLORS.primary}" style="border-radius:999px;"><a href="${escapeHtml(href)}" style="display:inline-block;padding:14px 30px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px;font-family:${FONT};">${escapeHtml(label)}</a></td></tr></table>`;
}

// Etiket/değer satırlarından oluşan sakin bir bilgi kutusu (randevu, plan özeti vb.).
export function infoBox(rows: Array<[string, string]>): string {
  const body = rows
    .map(
      ([label, value]) =>
        `<tr><td style="padding:7px 0;font-size:14px;color:${COLORS.muted};width:38%;vertical-align:top;">${escapeHtml(label)}</td><td style="padding:7px 0;font-size:15px;font-weight:600;color:${COLORS.forest};vertical-align:top;">${escapeHtml(value)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 20px;background:${COLORS.sage};border-radius:14px;"><tr><td style="padding:14px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${body}</table></td></tr></table>`;
}

// Adım listesi (hoş geldin e-postası).
export function steps(items: string[]): string {
  const rows = items
    .map(
      (item, index) =>
        `<tr><td style="padding:6px 0;width:34px;vertical-align:top;"><div style="width:26px;height:26px;border-radius:13px;background:${COLORS.lime};color:${COLORS.forest};font-size:14px;font-weight:800;line-height:26px;text-align:center;">${index + 1}</div></td><td style="padding:6px 0 6px 6px;font-size:15px;line-height:1.55;color:${COLORS.text};">${item}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px;">${rows}</table>`;
}

export function smallNote(html: string): string {
  return `<p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:${COLORS.muted};">${html}</p>`;
}

export interface LayoutOptions {
  // Gelen kutusu listesinde konunun yanında görünen kısa özet.
  preheader: string;
  bodyHtml: string;
  // Bu e-postayı neden aldığını açıklayan alt not.
  reason?: string;
}

export function renderEmail({ preheader, bodyHtml, reason }: LayoutOptions): string {
  const leaf = `<span style="display:inline-block;width:13px;height:9px;background:${COLORS.lime};border-radius:11px 0 11px 0;vertical-align:top;margin-left:3px;"></span>`;
  return `<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Dietisy</title></head>
<body style="margin:0;padding:0;background:${COLORS.page};font-family:${FONT};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLORS.page}"><tr><td align="center" style="padding:28px 14px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
<tr><td bgcolor="${COLORS.forest}" style="background:${COLORS.forest};border-radius:20px 20px 0 0;padding:26px 32px;">
<a href="${SITE_URL}" style="text-decoration:none;font-size:28px;font-weight:800;letter-spacing:-1px;color:#ffffff;font-family:${FONT};">dietisy${leaf}</a>
</td></tr>
<tr><td bgcolor="${COLORS.card}" style="background:${COLORS.card};padding:34px 32px 18px;border-left:1px solid ${COLORS.line};border-right:1px solid ${COLORS.line};">
${bodyHtml}
</td></tr>
<tr><td bgcolor="${COLORS.card}" style="background:${COLORS.card};padding:0 32px 28px;border-left:1px solid ${COLORS.line};border-right:1px solid ${COLORS.line};border-bottom:1px solid ${COLORS.line};border-radius:0 0 20px 20px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${COLORS.line};padding-top:18px;">
${reason ? `<p style="margin:0 0 10px;font-size:12px;line-height:1.6;color:${COLORS.muted};">${escapeHtml(reason)}</p>` : ""}
<p style="margin:0;font-size:12px;line-height:1.6;color:${COLORS.muted};">Dietisy · Diyetisyenler ve danışanlar için beslenme platformu<br><a href="${SITE_URL}" style="color:${COLORS.primary};text-decoration:none;">dietisy.com</a> · <a href="${SITE_URL}/iletisim" style="color:${COLORS.primary};text-decoration:none;">İletişim</a> · <a href="${SITE_URL}/kvkk-aydinlatma" style="color:${COLORS.primary};text-decoration:none;">KVKK Aydınlatma</a></p>
</td></tr></table>
</td></tr>
</table>
</td></tr></table>
</body></html>`;
}
