import { verifyToken } from "./auth.js";
import { users } from "../data/store.js";

// ============================================================
// AUTH_ENFORCE
// ============================================================
// false (الافتراضي): السيرفر يستقبل التوكن لو موجود لكنه لا يمنع
// أي طلب - عشان النسخة القديمة من التطبيق تفضل شغالة.
// true: كل الطلبات المحمية لازم يكون معاها توكن صحيح.
// ============================================================

function enforced() {
  return (
    String(
      process.env.AUTH_ENFORCE || ""
    )
      .trim()
      .toLowerCase() === "true"
  );
}

function readToken(req) {
  const header =
    req.headers.authorization || "";

  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return null;
  }

  // verifyToken يرفض أي توكن توقيعه غلط أو صيغته مش سليمة
  // (alg none، توكن من غير توقيع، توكن منتهي)
  return verifyToken(token);
}

const UNAUTHORIZED = {
  error: "غير مصرح. يجب تسجيل الدخول أولاً",
};

// ============================================================
// requireAuth
// ============================================================
// مسار لازم يكون معاه توكن صحيح مهما كانت قيمة AUTH_ENFORCE.
// بيستخدم في المسارات اللي بترجع بيانات شخصية.
// ============================================================

export function requireAuth(req, res, next) {
  const payload = readToken(req);

  if (!payload) {
    return res.status(401).json(UNAUTHORIZED);
  }

  req.auth = payload;

  next();
}

// ============================================================
// الطلبات العامة (بدون تسجيل دخول)
// ============================================================

function isPublicRequest(req) {
  const path = req.path;
  const method = req.method;

  if (path.startsWith("/auth/")) {
    return true;
  }

  if (path === "/chat") {
    return true;
  }

  if (method === "GET") {
    if (
      path === "/blood/centers" ||
      path === "/blood/centers/nearby" ||
      path === "/blood/hospitals"
    ) {
      return true;
    }

    if (
      /^\/blood\/centers\/[^/]+$/.test(path)
    ) {
      return true;
    }

    if (
      path === "/medicines" ||
      path ===
        "/medicines/partners/pharmacies"
    ) {
      return true;
    }

    if (
      /^\/medicines\/[^/]+$/.test(path)
    ) {
      return true;
    }

    if (path.startsWith("/medical/entities")) {
      return true;
    }
  }

  // إرسال طلب انضمام جهة طبية متاح قبل تسجيل الدخول
  if (
    method === "POST" &&
    path === "/medical/join-requests"
  ) {
    return true;
  }

  return false;
}

// ============================================================
// requireUser
// ============================================================
// لو فيه توكن صحيح: بنستبدل هوية المستخدم اللي الطلب بيقولها
// بهوية صاحب التوكن، فمحدش يقدر ينتحل حساب حد تاني.
// ============================================================

export function requireUser(req, res, next) {
  const payload = readToken(req);

  if (!payload) {
    if (isPublicRequest(req) || !enforced()) {
      return next();
    }

    return res.status(401).json(UNAUTHORIZED);
  }

  req.auth = payload;

  if (payload.role === "admin") {
    return next();
  }

  const user = users.find(
    (item) => item.id === payload.userId
  );

  if (!user) {
    if (!enforced()) {
      return next();
    }

    return res.status(401).json({
      error:
        "جلسة الدخول غير صالحة أو منتهية",
    });
  }

  req.authUser = user;

  // ربط الهوية بالتوكن في الأماكن اللي المسارات بتقرا منها
  try {
    if (req.body && typeof req.body === "object") {
      for (const key of [
        "userId",
        "ownerId",
        "requesterId",
      ]) {
        if (key in req.body) {
          req.body[key] = user.id;
        }
      }
    }
  } catch {
    // تجاهل: بعض الأجسام غير قابلة للتعديل
  }

  try {
    if (req.query && typeof req.query === "object") {
      if ("userId" in req.query) {
        req.query.userId = user.id;
      }

      if ("email" in req.query) {
        req.query.email = user.email;
      }
    }
  } catch {
    // تجاهل
  }

  next();
}

// ============================================================
// requireAdmin
// ============================================================
// 401 لو مفيش توكن صحيح (أو التوكن توقيعه غلط / منتهي / صيغته
// مش سليمة). 403 بس لصاحب توكن صحيح مش أدمن.
// القرار مش معتمد على AUTH_ENFORCE خالص.
// ============================================================

export function requireAdmin(req, res, next) {
  const payload = readToken(req);

  if (!payload) {
    return res.status(401).json(UNAUTHORIZED);
  }

  if (payload.role !== "admin") {
    return res.status(403).json({
      error:
        "هذا الإجراء متاح للإدارة فقط",
    });
  }

  req.auth = payload;

  next();
}
