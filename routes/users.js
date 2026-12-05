import express from "express";

import {
  users,
  myRequests,
  donors,
  saveStore,
} from "../data/store.js";

const router = express.Router();

// ============================================================
// GET current user
// ============================================================

router.get("/me", (req, res) => {
  // الهوية من التوكن أولاً، ولا نرجع أول مستخدم في القاعدة أبداً
  const authId = req.auth && req.auth.userId ? String(req.auth.userId) : "";

  if (!authId) {
    return res.status(401).json({
      error: "غير مصرح. سجّل الدخول أولاً",
    });
  }

  const found = users.find((u) => u.id === authId) || null;

  if (!found) {
    return res.status(404).json({ error: "المستخدم غير موجود" });
  }

  const { password: _pw, ...safeUser } = found;

  res.json(safeUser);
});

// ============================================================
// GET current user's requests
// ============================================================

router.get("/me/requests", (req, res) => {
  // الهوية من التوكن فقط. أي userId أو email في الـ query يُتجاهل.
  const authId = req.auth && req.auth.userId ? String(req.auth.userId) : "";

  if (!authId) {
    return res.status(401).json({
      error: "غير مصرح. سجّل الدخول أولاً",
    });
  }

  const currentUser = users.find((u) => u.id === authId) || null;

  if (!currentUser) {
    return res.status(404).json({
      error: "المستخدم غير موجود",
    });
  }

  // ==========================================================
  // إرجاع الطلبات الخاصة بالمستخدم الحالي فقط
  // ==========================================================

  const userRequests =
    myRequests.filter(
      (request) =>
        request.userId === currentUser.id ||
        request.requesterId === currentUser.id
    );

  res.json(userRequests);
});

// ============================================================
// تحديث موقع المستخدم
// ============================================================

router.put("/:id/location", (req, res) => {
  const authId = req.auth && req.auth.userId ? String(req.auth.userId) : "";

  if (!authId || req.params.id !== authId) {
    return res.status(403).json({
      error: "غير مسموح لك بتحديث موقع مستخدم آخر",
    });
  }

  const { lat, lng } = req.body;

  const user = users.find(
    (u) => u.id === req.params.id
  );

  if (!user) {
    return res.status(404).json({
      error: "المستخدم غير موجود",
    });
  }

  const latitude = Number(lat);
  const longitude = Number(lng);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return res.status(400).json({
      error: "إحداثيات الموقع غير صحيحة",
    });
  }

  // تحديث موقع المستخدم
  user.lat = latitude;
  user.lng = longitude;
  user.locationEnabled = true;

  // لو المستخدم متبرع، حدث موقعه داخل donors أيضًا
  const donor = donors.find(
    (d) => d.userId === user.id
  );

  if (donor) {
    donor.lat = latitude;
    donor.lng = longitude;
  }

  // حفظ التغييرات
  saveStore();

  const { password: _pw, ...safeUser } =
    user;

  res.json(safeUser);
});

export default router;
