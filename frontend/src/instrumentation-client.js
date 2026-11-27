// Tells the page loader (components/common/SearchLoader.js) when a navigation inside the application starts.
export function onRouterTransitionStart(url) {
  window.dispatchEvent(new CustomEvent("sf:navigate", { detail: url }));
}
