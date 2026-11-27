/** Same test as isMobileDevice() in the theme: tablets get the desktop page, phones the mobile page. */
export function isPhone(userAgent) {
  const agent = userAgent.toLowerCase();
  if (["tablet", "ipad"].some((word) => agent.includes(word))) return false;
  return ["iphone", "android", "phone"].some((word) => agent.includes(word));
}
