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
    name: String,
    myth: String,
    createdAt: { type: Date, default: Date.now },
  })
);
const memoryConstellations = [];

app.post("/api/myth", async (req, res) => {
  const { stars, shape } = req.body;
  try {
    if (!anthropic) {
      return res.json({
        name: "Unnamed Constellation",
        myth: "An unnamed pattern wanders across the ancient sky, waiting for a story.",
      });
    }
    const msg = await anthropic.messages.create({
      model: "claude-haiku-5-5",
      max_tokens: 300,
      messages: [{
        role: "user",
        content: `A stargazer drew a constellation: ${shape}. Invent an ancient myth for it.
Reply ONLY with JSON: {"name": "<poetic constellation name, 2-4 words>", "myth": "<2-3 sentence legend>"}`,
      }],
    });
    const text = msg.content[0].text.replace(/```json|```/g, "").trim();
    const { name, myth } = JSON.parse(text);
    if (mongoose.connection.readyState === 1) {
      await Constellation.create({ stars, shape, name, myth }).catch(() => {});
    } else {
      memoryConstellations.unshift({ stars, shape, name, myth, createdAt: new Date() });
      memoryConstellations.splice(100);
    }
    res.json({ name, myth });
  } catch (e) {
    console.error(e);
    res.status(500).json({ name: "Unnamed Star", myth: "The sky keeps its secrets." });
  }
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
  app.listen(5000, () => console.log("Server on :5000"));
}

export default app;