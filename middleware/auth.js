import crypto from "crypto";

const TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

function authSecret() {
  const secret = process.env.AUTH_SECRET;

  if (!secret || !secret.trim()) {
    throw new Error(
      "AUTH_SECRET is not set. Add it to the environment variables."
    );
  }

  return secret;
}

// ============================================================
// كلمات المرور: scrypt بدل النص العادي
// ============================================================

const SCRYPT_KEYLEN = 64;

export function isPasswordHash(value) {
  return (
    typeof value === "string" &&
    value.startsWith("scrypt$")
  );
}

export function hashPassword(password) {
  const salt = crypto
    .randomBytes(16)
    .toString("hex");

  const hash = crypto
    .scryptSync(
      String(password),
      salt,
      SCRYPT_KEYLEN
    )
    .toString("hex");

  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(stored, password) {
  if (
    typeof stored !== "string" ||
    typeof password !== "string"
  ) {
    return false;
  }

  // كلمة مرور قديمة مخزنة كنص عادي
  if (!isPasswordHash(stored)) {
    if (stored === "") {
      return false;
    }

    const a = Buffer.from(stored);
    const b = Buffer.from(password);

    return (
      a.length === b.length &&
      crypto.timingSafeEqual(a, b)
    );
  }

  const [, salt, hash] = stored.split("$");

  if (!salt || !hash) {
    return false;
  }

  const expected = Buffer.from(hash, "hex");

  const actual = crypto.scryptSync(
    String(password),
    salt,
    expected.length
  );

  return (
    expected.length === actual.length &&
    crypto.timingSafeEqual(expected, actual)
  );
}

// ============================================================
// التوكن
// ============================================================

export function createToken(
  userId,
  role = "user"
) {
  const payload = Buffer.from(
    JSON.stringify({
      userId,
      role,
      exp: Date.now() + TOKEN_TTL,
    })
  ).toString("base64url");

  const signature = crypto
    .createHmac("sha256", authSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== "string") {
    return null;
  }

  const [payload, signature] = token.split(".");

  if (!payload || !signature) {
    return null;
  }

  const expectedSignature = crypto
    .createHmac("sha256", authSecret())
    .update(payload)
    .digest("base64url");

  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(
    expectedSignature
  );

  if (
    actualBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(
      actualBuffer,
      expectedBuffer
    )
  ) {
    return null;
  }

  try {
    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    );

    if (!data.userId || !data.exp) {
      return null;
    }

    if (Date.now() > data.exp) {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}

export function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization || "";

  const [scheme, token] = authHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      error: "غير مصرح. يجب تسجيل الدخول أولاً",
    });
  }

  const payload = verifyToken(token);

  if (!payload) {
    return res.status(401).json({
      error: "جلسة الدخول غير صالحة أو منتهية",
    });
  }

  req.auth = payload;

  next();
}
