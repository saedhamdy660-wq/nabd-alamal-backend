import express from "express";
import crypto from "crypto";
import { OAuth2Client } from "google-auth-library";

import {
createToken,
hashPassword,
verifyPassword,
isPasswordHash,
} from "../middleware/auth.js";

import * as dbModule from "../data/db.js";

import * as storeModule from "../data/store.js";

const {
  users,
  donors,
  hospitals,
  pharmacies,
  bloodCenters,
  saveStore,
} = storeModule;

// لو نسخة data/store.js القديمة (اللي من غير otpCodes) لسه موجودة،
// الأكواد بتشتغل في الذاكرة بدل ما السيرفر يقع.
const otpCodes = Array.isArray(storeModule.otpCodes)
  ? storeModule.otpCodes
  : [];

const router = express.Router();

const googleClient = new OAuth2Client(
  process.env.GOOGLE_CLIENT_ID
);

// ============================================================
// Helpers
// ============================================================

function generateUserId() {
  let id;

  do {
    id =
      "u" +
      Date.now() +
      Math.floor(
        Math.random() * 10000
      );
  } while (
    users.some(
      (user) => user.id === id
    )
  );

  return id;
}

function generateDonorId() {
  let id;

  do {
    id =
      "d" +
      Date.now() +
      Math.floor(
        Math.random() * 10000
      );
  } while (
    donors.some(
      (donor) => donor.id === id
    )
  );

  return id;
}

// ============================================================
// Medical Entity Helper
// ============================================================

function findMedicalEntity(
  medicalEntityId
) {
  if (!medicalEntityId) {
    return null;
  }

  const hospital =
    hospitals.find(
      (item) =>
        item.id === medicalEntityId
    );

  if (hospital) {
    return {
      entity: hospital,
      type: "hospital",
    };
  }

  const pharmacy =
    pharmacies.find(
      (item) =>
        item.id === medicalEntityId
    );

  if (pharmacy) {
    return {
      entity: pharmacy,
      type: "pharmacy",
    };
  }

  const bloodCenter =
    bloodCenters.find(
      (item) =>
        item.id === medicalEntityId
    );

  if (bloodCenter) {
    return {
      entity: bloodCenter,
      type: "blood_center",
    };
  }

  return null;
}

// ============================================================
// Register
// ============================================================

router.post(
  "/register",
  async (req, res) => {
    const {
      name,
      email,
      phone,
      nationalId,
      password,
      accountType,
      bloodType,
      lastDonation,
      chronicDisease,
      lat,
      lng,
      medicalEntityId,
    } = req.body;

    if (
      !name ||
      !email ||
      !password
    ) {
      return res.status(400).json({
        error:
          "الاسم والبريد الإلكتروني وكلمة المرور مطلوبون",
      });
    }

    const cleanEmail =
      email.trim().toLowerCase();

    // ==========================================================
    // التحقق من شكل البريد الإلكتروني وقوة كلمة المرور
    // ==========================================================

    const emailOk =
      /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail);

    if (!emailOk) {
      return res.status(400).json({
        error: "صيغة البريد الإلكتروني غير صحيحة",
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        error: "كلمة المرور يجب أن تكون 6 أحرف على الأقل",
      });
    }

    // ==========================================================
    // منع إنشاء حساب Admin من خلال Signup
    // ==========================================================

    if (
      cleanEmail ===
      String(
        process.env.ADMIN_EMAIL || ""
      )
        .trim()
        .toLowerCase()
    ) {
      return res.status(403).json({
        error:
          "لا يمكن إنشاء حساب الإدارة من خلال التسجيل",
      });
    }

    // ==========================================================
    // التحقق من الجهة الطبية
    // ==========================================================

    let selectedMedicalEntity =
      null;

    let selectedMedicalEntityType =
      "";

    if (
      accountType === "medical"
    ) {
      if (!medicalEntityId) {
        return res.status(400).json({
          error:
            "يجب اختيار الجهة الطبية التي ينتمي إليها الحساب",
        });
      }

      const medicalEntity =
        findMedicalEntity(
          medicalEntityId
        );

      if (!medicalEntity) {
        return res.status(404).json({
          error:
            "الجهة الطبية المختارة غير موجودة أو غير معتمدة",
        });
      }

      selectedMedicalEntity =
        medicalEntity.entity;

      selectedMedicalEntityType =
        medicalEntity.type;
    }

    // ==========================================================
    // منع تكرار البريد الإلكتروني
    // ==========================================================

    const existingAccount = users.find(
      (u) =>
        String((u && u.email) || "")
          .trim()
          .toLowerCase() === cleanEmail
    );

    if (existingAccount) {
      return res.status(409).json({
        error:
          "الإيميل ده عليه حساب بالفعل. سجّل الدخول بدل ما تعمل حساب جديد.",
      });
    }

    // الحجز في قاعدة البيانات هو اللي بيمنع التكرار لو طلبين
    // وصلوا في نفس اللحظة على نسختين مختلفتين من السيرفر.
    const claimed = await claimEmailSafe(cleanEmail);

    if (claimed === null) {
      return res.status(503).json({
        error:
          "مش قادرين ننشئ الحساب دلوقتي. جرب تاني بعد شوية.",
      });
    }

    if (!claimed) {
      return res.status(409).json({
        error:
          "الإيميل ده عليه حساب بالفعل. سجّل الدخول بدل ما تعمل حساب جديد.",
      });
    }

    const latitude = Number(lat);
    const longitude = Number(lng);

    const newUser = {
      id: generateUserId(),

      name: name.trim(),

      email: cleanEmail,

      phone: phone || "",

      nationalId:
        nationalId || "",

      password:
        hashPassword(password),

      accountType:
        accountType || "user",

      role: "user",

      bloodType:
        accountType === "donor"
          ? bloodType || ""
          : "",

      lastDonation:
        accountType === "donor"
          ? lastDonation || ""
          : "",

      chronicDisease:
        accountType === "donor"
          ? Boolean(chronicDisease)
          : false,

      // ========================================================
      // Medical Entity
      // ========================================================

      medicalEntityId:
        accountType === "medical"
          ? selectedMedicalEntity.id
          : "",

      medicalEntityType:
        accountType === "medical"
          ? selectedMedicalEntityType
          : "",

      lat: Number.isFinite(latitude)
        ? latitude
        : 30.0444,

      lng: Number.isFinite(longitude)
        ? longitude
        : 31.2357,

      locationEnabled:
        Number.isFinite(latitude) &&
        Number.isFinite(longitude),

      phoneVerified: false,

      identityVerified: false,

      verificationStatus:
        "pending",
    };

    users.push(
      newUser
    );

    // ==========================================================
    // إنشاء متبرع حقيقي لو الحساب متبرع
    // ==========================================================

    if (
      accountType === "donor"
    ) {
      donors.push({
        id: generateDonorId(),

        userId: newUser.id,

        name: newUser.name,

        bloodType:
          newUser.bloodType,

        distanceKm: 0,

        lat: newUser.lat,

        lng: newUser.lng,

        donationsCount: 0,

        lastDonation:
          newUser.lastDonation,

        verified: false,
      });
    }

    // ==========================================================
    // حفظ المستخدم والمتبرع
    // ==========================================================

    saveStore();

    // ==========================================================
    // عدم إرسال كلمة المرور للـ Frontend
    // ==========================================================

    const {
      password: _pw,
      ...safeUser
    } = newUser;

    res.status(201).json({
      ...safeUser,
      token: createToken(
        safeUser.id,
        "user"
      ),
    });
  }
);

// ============================================================
// قفل تسجيل الدخول بعد محاولات كلمة سر غلط
// ============================================================
// 5 محاولات غلط في خلال 15 دقيقة = قفل 15 دقيقة.
// العداد بيترجع صفر بعد دخول ناجح، أو بعد ما الـ15 دقيقة
// بتوع الشباك يعدّوا من غير محاولات.
// ============================================================

const LOGIN_MAX_FAILURES = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCK_MS = 15 * 60 * 1000;

function arabicMinutes(minutes) {
  if (minutes <= 1) {
    return "دقيقة واحدة";
  }

  if (minutes === 2) {
    return "دقيقتين";
  }

  if (minutes <= 10) {
    return minutes + " دقايق";
  }

  return minutes + " دقيقة";
}

function loginLockRemaining(user) {
  const until = Number(
    (user && user.loginLockedUntil) || 0
  );

  if (until > Date.now()) {
    return Math.max(
      1,
      Math.ceil((until - Date.now()) / 1000)
    );
  }

  return 0;
}

function registerLoginFailure(user) {
  const now = Date.now();
  const firstAt = Number(
    user.loginFailedFirstAt || 0
  );

  if (!firstAt || now - firstAt > LOGIN_WINDOW_MS) {
    user.loginFailedFirstAt = now;
    user.loginFailedCount = 0;
  }

  user.loginFailedCount =
    Number(user.loginFailedCount || 0) + 1;

  if (user.loginFailedCount >= LOGIN_MAX_FAILURES) {
    user.loginLockedUntil = now + LOGIN_LOCK_MS;
    user.loginFailedCount = 0;
    user.loginFailedFirstAt = 0;
  }

  saveStore();
}

function clearLoginFailures(user) {
  if (!user) {
    return;
  }

  if (
    user.loginFailedCount ||
    user.loginFailedFirstAt ||
    user.loginLockedUntil
  ) {
    user.loginFailedCount = 0;
    user.loginFailedFirstAt = 0;
    user.loginLockedUntil = 0;

    saveStore();
  }
}

// لو قاعدة البيانات وقعت وقت الحجز، بنرجع null بدل ما نرمي خطأ
async function claimEmailSafe(email) {
  const claim = dbModule.claimEmail;

  // لو نسخة data/db.js القديمة لسه، بنكمل بالفحص اللي في الذاكرة
  // بدل ما السيرفر يقع.
  if (typeof claim !== "function") {
    console.error(
      "claimEmail is missing from data/db.js: email uniqueness guard is off"
    );

    return true;
  }

  try {
    return await claim(email);
  } catch (error) {
    console.error(
      "claimEmail failed:",
      error.message
    );

    return null;
  }
}

// ============================================================
// تأكيد البريد الإلكتروني بكود من 6 أرقام
// ============================================================
// send-code  : يبعت كود للميل. كود واحد شغال لكل ميل، صلاحيته 10 دقايق.
// check-code : يتأكد من الكود، ولو صح بيعلم الحساب phoneVerified
//              وبيرجع توكن الدخول.
// الكود نفسه ما بيتخزنش: بنخزن HMAC مفتاحه AUTH_SECRET.
// ============================================================

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_WRONG_ATTEMPTS = 5;
const SEND_WINDOW_MS = 60 * 60 * 1000;
const MAX_SENDS_PER_EMAIL = 5;
const MAX_SENDS_PER_IP = 20;

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const sendBuckets = new Map();

function otpSecret() {
  const secret = process.env.AUTH_SECRET;

  if (!secret || !secret.trim()) {
    throw new Error(
      "AUTH_SECRET is not set. Add it to the environment variables."
    );
  }

  return secret;
}

function hashCodeFor(email, code) {
  return crypto
    .createHmac("sha256", otpSecret())
    .update(email + "|" + code)
    .digest("hex");
}

function requestIp(req) {
  const forwarded = String(
    (req.headers && req.headers["x-forwarded-for"]) || ""
  );

  const first = forwarded.split(",")[0].trim();

  if (first) {
    return first;
  }

  if (req.socket && req.socket.remoteAddress) {
    return String(req.socket.remoteAddress);
  }

  return "unknown";
}

// حد أقصى لعدد مرات الإرسال لكل ميل ولكل IP في الساعة
function takeSend(map, key, limit) {
  const now = Date.now();

  let bucket = map.get(key);

  if (!bucket || now - bucket.start >= SEND_WINDOW_MS) {
    bucket = { start: now, count: 0 };
    map.set(key, bucket);
  }

  bucket.count += 1;

  if (map.size > 20000) {
    for (const [k, v] of map) {
      if (now - v.start >= SEND_WINDOW_MS) {
        map.delete(k);
      }
    }
  }

  return {
    allowed: bucket.count <= limit,
    retryAfter: Math.max(
      1,
      Math.ceil((bucket.start + SEND_WINDOW_MS - now) / 1000)
    ),
  };
}

function dropCode(email) {
  for (let i = otpCodes.length - 1; i >= 0; i -= 1) {
    if (otpCodes[i] && otpCodes[i].email === email) {
      otpCodes.splice(i, 1);
    }
  }
}

function dropExpiredCodes() {
  const now = Date.now();
  let changed = false;

  for (let i = otpCodes.length - 1; i >= 0; i -= 1) {
    const item = otpCodes[i];

    if (
      !item ||
      !item.expiresAt ||
      Number(item.expiresAt) <= now
    ) {
      otpCodes.splice(i, 1);
      changed = true;
    }
  }

  return changed;
}

function codeEmailHtml(code) {
  return (
    '<div dir="rtl" style="font-family:Arial,Helvetica,sans-serif;background:#f4faf8;padding:24px">' +
    '<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:16px;padding:28px;border:1px solid #d9efe9">' +
    '<div style="font-size:20px;font-weight:bold;color:#047b6c;margin-bottom:12px">واهب</div>' +
    '<div style="font-size:16px;color:#082b44;margin-bottom:18px">رمز تأكيد بريدك الإلكتروني</div>' +
    '<div style="font-size:34px;font-weight:bold;letter-spacing:8px;color:#01362d;background:#e8f7f3;border-radius:12px;padding:16px;text-align:center;direction:ltr">' +
    code +
    "</div>" +
    '<div style="font-size:14px;color:#445661;margin-top:18px">الكود صالح لمدة 10 دقايق. لو ما طلبتوش، تجاهل الرسالة دي.</div>' +
    "</div></div>"
  );
}

// ============================================================
// إرسال الكود على الميل
// ============================================================
// Gmail SMTP بكلمة سر التطبيق: مفيش دومين، ومفيش مزود تاني.
// nodemailer بيتحمّل وقت الحاجة بس، عشان لو لسه مش متثبت
// السيرفر ما يقعش، وبس إرسال الكود يفشل برسالة واضحة.
// ============================================================

let transporter = null;
let nodemailerModule = null;

function smtpSettings() {
  const user = String(
    process.env.GMAIL_USER || "saedhamdy660@gmail.com"
  ).trim();

  const pass = String(
    process.env.GMAIL_APP_PASSWORD || ""
  ).replace(/\s+/g, "");

  if (!pass) {
    throw new Error(
      "GMAIL_APP_PASSWORD is not set on the server"
    );
  }

  const port = Number(process.env.SMTP_PORT || 465);

  return {
    user,
    pass,
    port,
    host: String(
      process.env.SMTP_HOST || "smtp.gmail.com"
    ).trim(),
  };
}

async function getTransporter() {
  if (transporter) {
    return transporter;
  }

  if (!nodemailerModule) {
    nodemailerModule = await import("nodemailer");
  }

  const nodemailer =
    nodemailerModule.default || nodemailerModule;

  const settings = smtpSettings();

  transporter = nodemailer.createTransport({
    host: settings.host,
    port: settings.port,
    secure: settings.port === 465,
    auth: {
      user: settings.user,
      pass: settings.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });

  return transporter;
}

async function sendCodeByEmail(email, code) {
  const settings = smtpSettings();

  const senderName = String(
    process.env.EMAIL_FROM_NAME || "واهب"
  ).trim();

  const transport = await getTransporter();

  try {
    await transport.sendMail({
      from: '"' + senderName + '" <' + settings.user + ">",
      to: email,
      subject: "رمز تأكيد بريدك في واهب",
      html: codeEmailHtml(code),
      text:
        "رمز تأكيد بريدك في واهب: " +
        code +
        "\nالكود صالح لمدة 10 دقايق.",
    });
  } catch (error) {
    // اتصال ميت أو كلمة سر اتغيرت: المرة الجاية نعمل transporter جديد
    transporter = null;
    throw error;
  }
}

// ============================================================
// POST /auth/send-code  { email }
// ============================================================

router.post("/send-code", async (req, res) => {
  try {
    const email = String(
      (req.body && req.body.email) || ""
    )
      .trim()
      .toLowerCase();

    if (!emailPattern.test(email)) {
      return res.status(400).json({
        error: "صيغة البريد الإلكتروني غير صحيحة",
      });
    }

    const ip = requestIp(req);

    const perEmail = takeSend(
      sendBuckets,
      "email:" + email,
      MAX_SENDS_PER_EMAIL
    );

    if (!perEmail.allowed) {
      res.setHeader(
        "Retry-After",
        String(perEmail.retryAfter)
      );

      return res.status(429).json({
        error: "طلبت كود كتير. جرب تاني بعد شوية.",
        retryAfter: perEmail.retryAfter,
      });
    }

    const perIp = takeSend(
      sendBuckets,
      "ip:" + ip,
      MAX_SENDS_PER_IP
    );

    if (!perIp.allowed) {
      res.setHeader(
        "Retry-After",
        String(perIp.retryAfter)
      );

      return res.status(429).json({
        error: "طلبات كتير من نفس الجهاز. جرب تاني بعد شوية.",
        retryAfter: perIp.retryAfter,
      });
    }

    dropExpiredCodes();

    const existing = otpCodes.find(
      (item) => item && item.email === email
    );

    if (existing) {
      const waited =
        Date.now() - Number(existing.createdAt || 0);

      if (waited < RESEND_COOLDOWN_MS) {
        const retryAfter = Math.ceil(
          (RESEND_COOLDOWN_MS - waited) / 1000
        );

        res.setHeader(
          "Retry-After",
          String(retryAfter)
        );

        return res.status(429).json({
          error:
            "استنى " +
            retryAfter +
            " ثانية قبل ما تطلب كود جديد.",
          retryAfter,
        });
      }

      dropCode(email);
    }

    const code = String(
      crypto.randomInt(0, 1000000)
    ).padStart(6, "0");

    const now = Date.now();

    otpCodes.push({
      id:
        "otp" +
        now +
        Math.floor(Math.random() * 10000),
      email,
      codeHash: hashCodeFor(email, code),
      attempts: 0,
      createdAt: now,
      expiresAt: now + CODE_TTL_MS,
      ip,
    });

    await saveStore();

    try {
      await sendCodeByEmail(email, code);
    } catch (error) {
      console.error(
        "send-code delivery failed:",
        error.message
      );

      dropCode(email);
      await saveStore();

      return res.status(502).json({
        error:
          "مش قادرين نبعت الكود دلوقتي. جرب تاني بعد شوية.",
      });
    }

    return res.json({
      ok: true,
      sent: true,
      expiresIn: Math.floor(CODE_TTL_MS / 1000),
      resendAfter: Math.floor(
        RESEND_COOLDOWN_MS / 1000
      ),
    });
  } catch (error) {
    console.error(
      "send-code failed:",
      error.message
    );

    return res.status(500).json({
      error: "حصل خطأ غير متوقع. جرب تاني.",
    });
  }
});

// ============================================================
// POST /auth/check-code  { email, code }
// ============================================================

router.post("/check-code", async (req, res) => {
  try {
    const email = String(
      (req.body && req.body.email) || ""
    )
      .trim()
      .toLowerCase();

    const code = String(
      (req.body && req.body.code) || ""
    ).trim();

    if (!emailPattern.test(email)) {
      return res.status(400).json({
        error: "صيغة البريد الإلكتروني غير صحيحة",
      });
    }

    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({
        error: "الكود لازم يكون 6 أرقام",
      });
    }

    if (dropExpiredCodes()) {
      await saveStore();
    }

    const record = otpCodes.find(
      (item) => item && item.email === email
    );

    if (!record) {
      return res.status(400).json({
        error:
          "الكود انتهت صلاحيته. اطلب كود جديد.",
      });
    }

    if (
      Number(record.attempts || 0) >=
      MAX_WRONG_ATTEMPTS
    ) {
      dropCode(email);
      await saveStore();

      return res.status(429).json({
        error:
          "محاولات كتير على الكود. اطلب كود جديد.",
      });
    }

    const expected = String(record.codeHash || "");
    const actual = hashCodeFor(email, code);

    const match =
      expected.length === actual.length &&
      crypto.timingSafeEqual(
        Buffer.from(expected),
        Buffer.from(actual)
      );

    if (!match) {
      record.attempts =
        Number(record.attempts || 0) + 1;

      const left =
        MAX_WRONG_ATTEMPTS - record.attempts;

      if (left <= 0) {
        dropCode(email);
      }

      await saveStore();

      return res.status(400).json({
        error: "الرمز غير صحيح",
        attemptsLeft: Math.max(0, left),
      });
    }

    dropCode(email);

    const user = users.find(
      (item) =>
        String(item.email || "").toLowerCase() ===
        email
    );

    // الكود يثبت إنه صاحب الميل، مش إنه صاحب الهوية.
    // identityVerified بتتحدد في خطوة التحقق من الهوية.
    if (user) {
      user.phoneVerified = true;
    }

    await saveStore();

    if (!user) {
      return res.json({
        ok: true,
        verified: true,
        token: null,
      });
    }

    const {
      password: _otpPassword,
      ...safeUser
    } = user;

    return res.json({
      ok: true,
      verified: true,
      token: createToken(
        user.id,
        user.role || "user"
      ),
      user: safeUser,
    });
  } catch (error) {
    console.error(
      "check-code failed:",
      error.message
    );

    return res.status(500).json({
      error: "حصل خطأ غير متوقع. جرب تاني.",
    });
  }
});

// ============================================================
// Login
// ============================================================

router.post(
  "/login",
  (req, res) => {
    const {
      email,
      password,
    } = req.body;

    if (
      !email ||
      !password
    ) {
      return res.status(400).json({
        error:
          "البريد الإلكتروني وكلمة المرور مطلوبان",
      });
    }

    const cleanEmail =
      email.trim().toLowerCase();

    // ==========================================================
    // Admin Login
    // ==========================================================
    // حساب الإدارة لا يتم تخزينه داخل users
    // ولا يمكن إنشاؤه من Signup.
    //
    // بيانات الدخول تأتي من Environment Variables:
    //
    // ADMIN_EMAIL
    // ADMIN_PASSWORD
    // ==========================================================

    const adminEmail =
      String(
        process.env.ADMIN_EMAIL || ""
      )
        .trim()
        .toLowerCase();

    const adminPassword =
      String(
        process.env.ADMIN_PASSWORD || ""
      );

    if (
      adminEmail &&
      adminPassword &&
      cleanEmail === adminEmail &&
      password === adminPassword
    ) {
      return res.json({
        id: "admin",
        name: "مدير النظام",
        email: adminEmail,
        accountType: "admin",
        role: "admin",
        medicalEntityId: "",
        medicalEntityType: "",
        token: createToken(
          "admin",
          "admin"
        ),
      });
    }

    // ==========================================================
    // User / Donor / Medical Login
    // ==========================================================

    const found = users.find(
      (u) =>
        String((u && u.email) || "")
          .trim()
          .toLowerCase() === cleanEmail
    );

    // ==========================================================
    // قفل مؤقت بعد محاولات كلمة سر غلط
    // ==========================================================

    if (found) {
      const remaining = loginLockRemaining(found);

      if (remaining > 0) {
        res.setHeader(
          "Retry-After",
          String(remaining)
        );

        return res.status(429).json({
          error:
            "الحساب متوقف مؤقتًا بعد " +
            LOGIN_MAX_FAILURES +
            " محاولات بكلمة سر غلط. جرب تاني بعد " +
            arabicMinutes(
              Math.ceil(remaining / 60)
            ) +
            ".",
          retryAfter: remaining,
        });
      }
    }

    if (
      !found ||
      !verifyPassword(
        found.password,
        password
      )
    ) {
      if (found) {
        registerLoginFailure(found);
      }

      return res.status(401).json({
        error:
          "البريد الإلكتروني أو كلمة المرور غير صحيحة",
      });
    }

    clearLoginFailures(found);

    // ترقية أي كلمة مرور قديمة لسه مخزنة كنص عادي
    if (!isPasswordHash(found.password)) {
      found.password =
        hashPassword(password);

      saveStore();
    }

    // ==========================================================
    // منع أي مستخدم عادي من استخدام role=admin
    // ==========================================================

    const safeAccount = {
      ...found,
      role:
        found.role === "admin"
          ? "user"
          : found.role || "user",
    };

    const {
      password: _pw,
      ...safeUser
    } = safeAccount;

    res.json({
      ...safeUser,
      token: createToken(
        safeUser.id,
        "user"
      ),
    });
  }
);

// ============================================================
// Google Login
// ============================================================

router.post(
  "/google",
  async (req, res) => {
    try {
      const {
        credential,
      } = req.body;

      if (!credential) {
        return res.status(400).json({
          error:
            "لم يتم إرسال بيانات Google",
        });
      }

      if (
        !process.env.GOOGLE_CLIENT_ID
      ) {
        console.error(
          "GOOGLE_CLIENT_ID is not configured"
        );

        return res.status(500).json({
          error:
            "إعدادات تسجيل الدخول بواسطة Google غير مكتملة",
        });
      }

      const ticket =
        await googleClient.verifyIdToken(
          {
            idToken:
              credential,

            audience:
              process.env.GOOGLE_CLIENT_ID,
          }
        );

      const payload =
        ticket.getPayload();

      if (!payload) {
        return res.status(401).json({
          error:
            "بيانات Google غير صالحة",
        });
      }

      const {
        sub: googleId,
        email,
        name,
        picture,
        email_verified,
      } = payload;

      if (
        !email ||
        !email_verified
      ) {
        return res.status(401).json({
          error:
            "لم يتم التحقق من البريد الإلكتروني بواسطة Google",
        });
      }

      const cleanEmail =
        email.trim().toLowerCase();

      // ========================================================
      // Google لا ينشئ حساب Admin
      // ========================================================

      const adminEmail =
        String(
          process.env.ADMIN_EMAIL || ""
        )
          .trim()
          .toLowerCase();

      if (
        adminEmail &&
        cleanEmail === adminEmail
      ) {
        return res.status(403).json({
          error:
            "حساب الإدارة يجب تسجيل الدخول إليه باستخدام بيانات الإدارة",
        });
      }

      let found = users.find(
        (u) =>
          u.email.toLowerCase() ===
          cleanEmail
      );

      // ========================================================
      // إنشاء مستخدم Google جديد
      // ========================================================

      if (!found) {
        const newUser = {
          id:
            generateUserId(),

          name:
            name ||
            cleanEmail.split(
              "@"
            )[0],

          email:
            cleanEmail,

          phone: "",

          nationalId: "",

          password: "",

          accountType:
            "user",

          role: "user",

          bloodType: "",

          lastDonation: "",

          chronicDisease:
            false,

          medicalEntityId: "",

          medicalEntityType: "",

          lat: 30.0444,

          lng: 31.2357,

          locationEnabled:
            false,

          googleId,

          avatar:
            picture || "",

          phoneVerified:
            false,

          identityVerified:
            false,

          verificationStatus:
            "pending",
        };

        users.push(
          newUser
        );

        found =
          newUser;

        // حفظ مستخدم Google الجديد
        saveStore();
      }

      // ========================================================
      // تحديث بيانات Google للمستخدم الموجود
      // ========================================================

      else {
        let changed =
          false;

        if (
          !found.googleId
        ) {
          found.googleId =
            googleId;

          changed =
            true;
        }

        if (
          picture &&
          found.avatar !==
            picture
        ) {
          found.avatar =
            picture;

          changed =
            true;
        }

        if (changed) {
          saveStore();
        }
      }

      // ========================================================
      // التأكد أن Google User ليس Admin
      // ========================================================

      const safeAccount = {
        ...found,
        role:
          found.role === "admin"
            ? "user"
            : found.role || "user",
      };

      // ========================================================
      // عدم إرسال كلمة المرور
      // ========================================================

      const {
        password: _pw,
        ...safeUser
      } = safeAccount;

      res.json({
        ...safeUser,
        token: createToken(
          safeUser.id,
          "user"
        ),
      });
    } catch (error) {
      console.error(
        "Google login error:",
        error
      );

      res.status(401).json({
        error:
          "فشل تسجيل الدخول بواسطة Google",
      });
    }
  }
);

export default router;
