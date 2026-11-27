let loader = null;

export const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

export function loadGoogleMaps() {
  if (window.google?.maps) return Promise.resolve();
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      window.__sfMapsReady = resolve;
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAPS_KEY)}&callback=__sfMapsReady&loading=async`;
      script.onerror = () => {
        loader = null;
        reject(new Error("Google Maps could not be loaded"));
      };
      document.head.appendChild(script);
    });
  }
  return loader;
}
