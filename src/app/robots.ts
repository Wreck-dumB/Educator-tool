import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://sparkplay-lyart.vercel.app";

// Only the public marketing pages should be indexed. Everything else is a
// signed-in app screen that holds centre and child data.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/$", "/tour", "/faq", "/about", "/privacy", "/terms", "/demo"],
      disallow: "/",
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
