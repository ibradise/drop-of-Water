export const SITE_NAME = "Drop of Water";
export const SITE_TAGLINE = "Clean water, funded together";
export const SITE_DESCRIPTION =
  "Drop of Water is a crowdfunding platform for water-infrastructure projects. Fund wells, sponsor campaigns, and see your impact.";

const FALLBACK_SITE_URL = "http://localhost:3000";

const configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();

export const SITE_URL = (
  configuredSiteUrl && configuredSiteUrl.length > 0 ? configuredSiteUrl : FALLBACK_SITE_URL
).replace(/\/+$/, "");

export const SITE_TITLE = `${SITE_NAME} — ${SITE_TAGLINE}`;
