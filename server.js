import express from "express";
import cors from "cors";

import { requireUser } from "./middleware/session.js";

import bloodRoutes from "./routes/blood.js";
import medicineRoutes from "./routes/medicine.js";
import notificationRoutes from "./routes/notifications.js";
import userRoutes from "./routes/users.js";
import authRoutes from "./routes/auth.js";
import chatRoutes from "./routes/chat.js";
import medicalRoutes from "./routes/medical.js";

const app = express();
const PORT = process.env.PORT || 5000;

// =========================
// AUTH_SECRET إلزامي
// =========================
if (
  !process.env.AUTH_SECRET ||
  !String(
    process.env.AUTH_SECRET
  ).trim()
) {
  console.error(
    "AUTH_SECRET is not set. Add it to the environment variables, then start the server again."
  );

  process.exit(1);
}

app.use(cors());
app.use(express.json());

// =========================
// Health Check
// =========================
app.get("/", (req, res) => {
  res.send("Nabd Al-Amal API is running ✅");
});

// =========================
// Authentication
// =========================
app.use("/api", requireUser);

// =========================
// API Routes
// =========================
app.use("/api/blood", bloodRoutes);

app.use("/api/medicines", medicineRoutes);

app.use(
  "/api/notifications",
  notificationRoutes
);

app.use("/api/users", userRoutes);

app.use("/api/auth", authRoutes);

app.use("/api/chat", chatRoutes);

// =========================
// Medical Entity Routes
// =========================
app.use(
  "/api/medical",
  medicalRoutes
);

// =========================
// Start Server
// =========================
app.listen(PORT, () => {
  console.log(
    `🚑 Nabd Al-Amal backend running on port ${PORT}`
  );
});
