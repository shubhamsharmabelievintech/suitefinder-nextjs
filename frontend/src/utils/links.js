export const WP_URL = (process.env.NEXT_PUBLIC_WORDPRESS_URL || "").replace(/\/$/, "");

/** Link to a page that still lives on the WordPress site. */
export const wpLink = (path = "/") => `${WP_URL}${path}`;
