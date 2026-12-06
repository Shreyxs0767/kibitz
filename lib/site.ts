// Vercel sets this to the live domain (and to a custom domain once one is added); the fallback is today's address.
export const SITE_URL = `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "kibitz-mu.vercel.app"}`;
