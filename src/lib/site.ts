/** Public origin of the deployed site, used for canonical URLs, the sitemap and social cards. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://hrithikm.vercel.app").replace(/\/$/, "");

export const SITE_ROUTES = ["/", "/work", "/experience", "/about", "/resume", "/contact", "/privacy-policy", "/terms-of-service"];
