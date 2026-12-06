import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/danisan", "/diyetisyen/", "/giris", "/kayit", "/sifre-sifirla", "/eposta-dogrula"] }],
    sitemap: "https://dietisy.com/sitemap.xml",
  };
}
