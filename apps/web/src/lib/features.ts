// Gerçek ödeme sağlayıcısı bağlanana kadar canlıda satın alma kapalı (API'de mock ödeme de kapalı).
// Geliştirmede mock akış denenebilsin diye açık kalır.
export const ONLINE_PAYMENTS_ENABLED = process.env.NODE_ENV !== "production";
