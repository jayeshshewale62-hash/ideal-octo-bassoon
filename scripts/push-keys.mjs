#!/usr/bin/env node
// Generates the secrets web push needs. Run once, then store them (never commit them):
//   node scripts/push-keys.mjs
// Pages project (Settings → Variables and Secrets, as secrets):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, PUSH_CRON_SECRET  (optional: VAPID_SUBJECT)
// Push cron Worker (workers/push-cron):  PUSH_CRON_SECRET (the same value)
// Changing the VAPID keys later cuts off every existing subscriber.
import { generateKeyPairSync, randomBytes } from "node:crypto";

const { privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
const jwk = privateKey.export({ format: "jwk" });
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, "base64url"), Buffer.from(jwk.y, "base64url")]);
console.log(`VAPID_PUBLIC_KEY=${pub.toString("base64url")}`);
console.log(`VAPID_PRIVATE_KEY=${jwk.d}`);
console.log(`PUSH_CRON_SECRET=${randomBytes(32).toString("base64url")}`);
