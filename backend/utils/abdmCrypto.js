// ABDM health-record encryption (M2 sends, M3 receives): ECDH on Curve25519, HKDF-SHA256, AES-256-GCM.
// Scheme is the one in ABDM's M2 design page. Not yet round-tripped against ABDM's own Fidelius tool.
// ponytail: public keys go out as base64 of the raw 32 bytes and are read as raw 32 bytes or X.509 DER; if ABDM's sandbox refuses that, change pub()/readPub() only.
import crypto from "crypto";

const SPKI_X25519 = Buffer.from("302a300506032b656e032100", "hex"); // DER prefix of an X25519 public key
const pub = (key) => key.export({ type: "spki", format: "der" }).subarray(-32).toString("base64");
const readPub = (b64) => {
  let raw = Buffer.from(b64, "base64");
  if (raw.length === 44 && raw.subarray(0, 12).equals(SPKI_X25519)) raw = raw.subarray(12);
  if (raw.length !== 32) throw new Error("Unusable public key length " + raw.length);
  return crypto.createPublicKey({ key: Buffer.concat([SPKI_X25519, raw]), format: "der", type: "spki" });
};

export const newKeys = () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("x25519");
  return { privateKey, publicKey: pub(publicKey), nonce: crypto.randomBytes(32).toString("base64") };
};

// salt = first 20 bytes and IV = last 12 bytes of (nonceP xor nonceU); key = HKDF-SHA256 over the shared secret, empty info
function session(privateKey, otherPublic, nonceA, nonceB) {
  const a = Buffer.from(nonceA, "base64"), b = Buffer.from(nonceB, "base64");
  if (a.length !== 32 || b.length !== 32) throw new Error("A nonce must be 32 bytes");
  const x = Buffer.alloc(32); for (let i = 0; i < 32; i++) x[i] = a[i] ^ b[i];
  const secret = crypto.diffieHellman({ privateKey, publicKey: readPub(otherPublic) });
  return { key: Buffer.from(crypto.hkdfSync("sha256", secret, x.subarray(0, 20), Buffer.alloc(0), 32)), iv: x.subarray(20) };
}

// provider side: the requester's public key and nonce arrive with the request; ours go back with the data
export function encryptForRequester(plain, requester) {
  const mine = newKeys();
  const { key, iv } = session(mine.privateKey, requester.dhPublicKey, mine.nonce, requester.nonce);
  const c = crypto.createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([c.update(String(plain), "utf8"), c.final(), c.getAuthTag()]).toString("base64");
  return { data, keyMaterial: { cryptoAlg: "ECDH", curve: "Curve25519", dhPublicKey: mine.publicKey, nonce: mine.nonce } };
}

// requester side: our private key and nonce stayed here; the provider's come with the data
export function decryptFromProvider(data, provider, mine) {
  const { key, iv } = session(mine.privateKey, provider.dhPublicKey, mine.nonce, provider.nonce);
  const raw = Buffer.from(data, "base64");
  const d = crypto.createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  d.setAuthTag(raw.subarray(-16));
  return Buffer.concat([d.update(raw.subarray(0, -16)), d.final()]).toString("utf8");
}
