import test from "node:test";
import assert from "node:assert/strict";
import { newKeys, encryptForRequester, decryptFromProvider } from "../../utils/abdmCrypto.js";

test("a record encrypted by the provider is read by the requester, and tampering is caught", () => {
  const hiu = newKeys();
  const sent = encryptForRequester('{"resourceType":"Bundle","note":"रोगी"}', { dhPublicKey: hiu.publicKey, nonce: hiu.nonce });
  assert.equal(decryptFromProvider(sent.data, sent.keyMaterial, hiu), '{"resourceType":"Bundle","note":"रोगी"}');
  const bad = Buffer.from(sent.data, "base64"); bad[0] ^= 1;
  assert.throws(() => decryptFromProvider(bad.toString("base64"), sent.keyMaterial, hiu));
  assert.throws(() => decryptFromProvider(sent.data, sent.keyMaterial, newKeys()), "another requester cannot read it");
  const again = encryptForRequester("x", { dhPublicKey: hiu.publicKey, nonce: hiu.nonce });
  assert.notEqual(again.keyMaterial.dhPublicKey, sent.keyMaterial.dhPublicKey, "fresh keys every transfer");
});
