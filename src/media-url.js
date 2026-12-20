const ALLOWED_DOMAINS = ["youtube.com", "youtu.be", "instagram.com", "tiktok.com"];

export function validateMediaUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("URL tidak valid.");
  }

  const hostAllowed = ALLOWED_DOMAINS.some(
    (domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`),
  );
  if (url.protocol !== "https:" || !hostAllowed || (url.port && url.port !== "443")) {
    throw new Error("Gunakan tautan HTTPS publik dari YouTube, Instagram, atau TikTok.");
  }
  return url.toString();
}
