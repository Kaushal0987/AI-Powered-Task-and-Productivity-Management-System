const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');
const { promisify } = require('node:util');

const deriveKey = promisify(scrypt);
const cost = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const format = `scrypt$${cost.N}$${cost.r}$${cost.p}$`;

async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await deriveKey(password, salt, 64, cost);
  return `${format}${salt.toString('base64url')}$${hash.toString('base64url')}`;
}

async function verifyPassword(password, storedHash) {
  let salt = Buffer.alloc(16);
  let expected = Buffer.alloc(64);
  let valid = false;

  if (storedHash?.startsWith(format)) {
    const [encodedSalt, encodedHash, extra] = storedHash.slice(format.length).split('$');
    if (encodedSalt?.length === 22 && encodedHash?.length === 86 && extra === undefined) {
      const decodedSalt = Buffer.from(encodedSalt, 'base64url');
      const decodedHash = Buffer.from(encodedHash, 'base64url');
      if (decodedSalt.length === salt.length && decodedHash.length === expected.length) {
        salt = decodedSalt;
        expected = decodedHash;
        valid = true;
      }
    }
  }

  // Spend the same key derivation work for unknown accounts.
  const derived = await deriveKey(password, salt, expected.length, cost);
  return timingSafeEqual(derived, expected) && valid;
}

module.exports = { hashPassword, verifyPassword };
