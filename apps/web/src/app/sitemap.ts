import type { MetadataRoute } from "next";

// Herkese açık sayfalar. Diyetisyen profilleri ve makaleler dinamik olduğu için sonradan eklenebilir.
const ROUTES = ["", "/kalori-hesaplama", "/diyetisyenler", "/makaleler", "/iletisim", "/kvkk-aydinlatma", "/kullanim-kosullari"];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return ROUTES.map((path) => ({
    url: `https://dietisy.com${path}`,
    lastModified: now,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : path === "/kalori-hesaplama" ? 0.9 : 0.6,
  }));
}
