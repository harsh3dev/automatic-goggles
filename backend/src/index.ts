import express from "express";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config({ path: "../.env" });

if (process.env.NODE_TLS_REJECT_UNAUTHORIZED === "0") {
  console.warn("WARNING: TLS certificate verification is disabled (NODE_TLS_REJECT_UNAUTHORIZED=0)");
}

import { testsRouter } from "./routes/tests";

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

app.use("/api", testsRouter);

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
