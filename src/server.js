import express from "express";
import { addBoost } from "./webhooks/boostHandler.js";
import { verifySignature } from "./webhooks/verifier.js";

const app = express();
app.use(express.json());

app.post("/webhook/boost", (req, res) => {
  const { mintAddress, boostTier, signature } = req.body;

  if (!verifySignature({ mintAddress, boostTier }, signature)) {
    return res.status(401).json({ error: "Invalid signature" });
  }

  addBoost(mintAddress, boostTier);
  res.json({ status: "Boost added" });
});

export function startServer() {
  app.listen(3000, () => console.log("Webhook running on port 3000"));
}
