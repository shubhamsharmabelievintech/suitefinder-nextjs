import "server-only";
import { apiData } from "@/lib/api";

// Data of the other pages, read from the backend on every request. null = there is no such page.

const part = encodeURIComponent;

export const readContent = (slug, number) => apiData(`/content/${part(slug)}${number ? `?page=${number}` : ""}`);
export const readCity = (slug, page) => apiData(`/listing/cities/${part(slug)}?page=${page}`);
export const readPlans = () => apiData("/pages/plans");
export const readBrandPage = (slug) => apiData(`/brands/${part(slug)}`);

/** "cookie" is the Cookie header with the visitor's session, so the buttons show their state. */
export const readLocationPage = (slug, cookie) => apiData(`/location-pages/${part(slug)}`, { headers: cookie ? { cookie } : undefined });
