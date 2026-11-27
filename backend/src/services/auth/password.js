import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";

// Checks a password against a hash made by WordPress, so users keep their passwords (same rules as wp_check_password).

const ITOA64 = "./0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const md5 = (...parts) => parts.reduce((hash, part) => hash.update(part), createHash("md5")).digest();
const equal = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** phpass' own base64 variant. */
function encode64(bytes) {
  let output = "";
  let i = 0;
  while (i < bytes.length) {
    let value = bytes[i++];
    output += ITOA64[value & 0x3f];
    if (i < bytes.length) value |= bytes[i] << 8;
    output += ITOA64[(value >> 6) & 0x3f];
    if (i++ >= bytes.length) break;
    if (i < bytes.length) value |= bytes[i] << 16;
    output += ITOA64[(value >> 12) & 0x3f];
    if (i++ >= bytes.length) break;
    output += ITOA64[(value >> 18) & 0x3f];
  }
  return output;
}

/** "$P$..." hashes (WordPress before 6.8). */
function checkPhpass(password, hash) {
  const rounds = ITOA64.indexOf(hash[3]);
  if (hash.length !== 34 || rounds < 7 || rounds > 24) return false;
  let digest = md5(hash.slice(4, 12), password);
  for (let i = 0; i < 2 ** rounds; i++) digest = md5(digest, password);
  return equal(hash.slice(0, 12) + encode64(digest), hash);
}

const prehash = (password) => createHmac("sha384", "wp-sha384").update(password).digest("base64");

/** A new hash in the format of WordPress 6.8+, so both systems can read it. */
export const hashPassword = async (password) => `$wp${await bcrypt.hash(prehash(String(password).trim()), 12)}`;

async function check(password, hash) {
  if (hash.startsWith("$P$") || hash.startsWith("$H$")) return checkPhpass(password, hash);
  // "$wp$2y$..." (WordPress 6.8+): bcrypt over an HMAC of the password
  if (hash.startsWith("$wp$")) return bcrypt.compare(prehash(password), hash.slice(3));
  if (hash.startsWith("$2")) return bcrypt.compare(password, hash);
  if (hash.length === 32) return equal(md5(password).toString("hex"), hash);
  return false;
}

/** PHP addslashes(): WordPress hashes some passwords in this "slashed" form. */
const slashed = (value) => value.replace(/[\\'"]/g, "\\$&").replace(/\0/g, "\\0");

export async function verifyPassword(password, hash) {
  const text = String(password).trim();
  if (!text || text.length > 4096 || !hash) return false;
  if (await check(text, hash)) return true;
  return slashed(text) !== text && check(slashed(text), hash);
}
