
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const opportunitiesRouter = require("./src/routes/opportunities");
const routesRouter = require("./src/routes/routes");
const protocolsRouter = require("./src/routes/protocols");
const yieldsRouter = require("./src/routes/yields");

const app = express();

// Allow both Vite development ports
// Allow local development and deployed Vercel frontend
const allowedOrigins = [
  process.env.CLIENT_ORIGIN,
  "http://localhost:5173",
  "http://localhost:5174",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174"
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins
  })
);

app.use(express.json());

// Health check
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "LIQUIDITYX API",
    mode: "demo",
    persistence:
      mongoose.connection.readyState === 1 ? "mongodb" : "memory"
  });
});

// API routes
app.use("/api/opportunities", opportunitiesRouter);
app.use("/api/routes", routesRouter);
app.use("/api/protocols", protocolsRouter);
app.use("/api/yields", yieldsRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: "API endpoint not found",
    path: req.originalUrl
  });
});

// Error handler
app.use((err, _req, res, _next) => {
  console.error("Server error:", err);

  res.status(500).json({
    error: "Unexpected server error"
  });
});

const port = process.env.PORT || 5000;

async function start() {
  if (process.env.MONGODB_URI) {
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      console.log("MongoDB connected");
    } catch (error) {
      console.warn(
        "MongoDB unavailable; continuing in demo mode:",
        error.message
      );
    }
  }

  app.listen(port, () => {
    console.log(`LIQUIDITYX API listening on port ${port}`);
  });
}

start();
