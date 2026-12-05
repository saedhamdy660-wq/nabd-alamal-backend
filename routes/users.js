import express from "express";

import {
  users,
  myRequests,
  donors,
  saveStore,
} from "../data/store.js";

import { authenticateToken } from "../middleware/auth.js";

const router = express.Router();

// ============================================================
// Helpers
// ============================================================

function publicUser(user) {
  const { password: _pw, ...safeUser } = user;

  return safeUser;
}

// ============================================================
// GET current user
//
// الهوية من التوكن فقط. لا يوجد أي رجوع إلى users[0]
// ولا قراءة مستخدم آخر عن طريق email.
// ============================================================

router.get("/me", authenticateToken, (req, res) => {
  const found = users.find(
    (u) => u.id === req.auth.userId
  );

  if (!found) {
    return res.status(404).json({
      error: "المستخدم غير موجود",
    });
  }

  res.json(publicUser(found));
});

// ============================================================
// GET current user's requests
//
// التوكن مطلوب. أي userId أو email في الـ query يتم تجاهله،
// ونرجع طلبات صاحب التوكن فقط.
// ============================================================

router.get(
  "/me/requests",
  authenticateToken,
  (req, res) => {
    const userRequests = myRequests.filter(
      (request) =>
        request.userId === req.auth.userId ||
        request.requesterId === req.auth.userId
    );

    res.json(userRequests);
  }
);

// ============================================================
// تحديث موقع المستخدم
//
// كل مستخدم يحدّث موقعه هو فقط.
// ============================================================

router.put(
  "/:id/location",
  authenticateToken,
  (req, res) => {
    if (req.params.id !== req.auth.userId) {
      return res.status(403).json({
        error:
          "غير مسموح لك بتحديث موقع مستخدم آخر",
      });
    }

    const { lat, lng } = req.body;

    const user = users.find(
      (u) => u.id === req.auth.userId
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

    res.json(publicUser(user));
  }
);

export default router;
