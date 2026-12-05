import express from "express";
import { notifications } from "../data/store.js";
import { requireAuth } from "../middleware/session.js";

const router = express.Router();

// ============================================================
// GET /api/notifications
// ============================================================
// إشعارات صاحب التوكن فقط. أي userId في الـ query يُتجاهل،
// إلا لو صاحب التوكن أدمن.
// ============================================================

router.get("/", requireAuth, (req, res) => {
  const isAdmin = req.auth.role === "admin";

  const queryUserId = req.query.userId
    ? String(req.query.userId)
    : "";

  const userId =
    isAdmin && queryUserId
      ? queryUserId
      : String(req.auth.userId);

  const userNotifications = notifications.filter(
    (notification) =>
      notification.recipientId === userId
  );

  res.json(userNotifications);
});

export default router;
