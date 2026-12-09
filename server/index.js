import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import Anthropic from "@anthropic-ai/sdk";

if (process.env.VERCEL !== "1") {
  dotenv.config({ path: "server/.env" });
}
const app = express();
app.use(cors());
app.use(express.json());

const anthropic = process.env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  : null;

const Constellation = mongoose.model(
  "Constellation",
  new mongoose.Schema({
    stars: Array,
    shape: String,
    gesture: String,
    name: String,
    myth: String,
    createdAt: { type: Date, default: Date.now },
  })
);
const memoryConstellations = [];
const fallbackNames = [
  "The Wandering Thread",
  "Moon's Lost Lantern",
  "The Silent Loom",
  "Ember Crown",
  "The Drifting Kite",
];
const fallbackMyths = [
  "Long ago, a weaver stitched her wishes into the night, and the sky kept the pattern.",
  "They say this shape appears whenever a traveler finds their way home.",
  "A lantern-keeper dropped his light, and the stars held it in place forever.",
];
const pick = (items) => items[Math.floor(Math.random() * items.length)];

app.post("/api/myth", async (req, res) => {
  const { stars, shape, gesture } = req.body;
  const symbol =
    gesture && gesture !== "freeform"
      ? `The stargazer deliberately traced a ${gesture}, so weave that symbol into the myth.`
      : "The shape is abstract, so let the myth be mysterious.";
  let name;
  let myth;

  if (anthropic) {
    try {
      const msg = await anthropic.messages.create({
        model: "claude-haiku-5-5",
        max_tokens: 300,
        messages: [{
          role: "user",
          content: `A stargazer drew a constellation: ${shape}. ${symbol} Invent an ancient myth for it.
Reply ONLY with JSON: {"name": "<poetic constellation name, 2-4 words>", "myth": "<2-3 sentence legend>"}`,
        }],
      });
      const text = msg.content[0].text.replace(/```json|```/g, "").trim();
      ({ name, myth } = JSON.parse(text));
    } catch (e) {
      console.error("MYTH ERROR:", e.status || "", e.message);
    }
  }

  name = name || pick(fallbackNames);
  myth = myth || pick(fallbackMyths);
  const constellation = { stars, shape, gesture, name, myth };

  if (mongoose.connection.readyState === 1) {
    await Constellation.create(constellation).catch(() => {});
  } else {
    memoryConstellations.unshift({ ...constellation, createdAt: new Date() });
    memoryConstellations.splice(100);
  }
  res.json({ name, myth });
});

app.get("/api/constellations", async (_req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.json(memoryConstellations);
  }
  const docs = await Constellation.find().sort({ createdAt: -1 }).limit(100);
  return res.json(docs);
});

if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 3000 })
    .then(() => console.log("Mongo connected"))
    .catch(() => console.log("Mongo unavailable; using in-memory mode"));
}

if (process.env.VERCEL !== "1") {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Server on :${port}`));
}

export default app;