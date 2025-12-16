import crypto from "crypto";
import { CONFIG } from "../config.js";

export function verifySignature(payload, signature) {
  const hash = crypto
    .createHmac("sha256", CONFIG.WEBHOOK_SECRET)
    .update(JSON.stringify(payload))
    .digest("hex");

  return hash === signature;
}
