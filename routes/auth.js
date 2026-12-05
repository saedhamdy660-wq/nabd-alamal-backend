import express from "express";
import { OAuth2Client } from "google-auth-library";

import {
createToken,
hashPassword,
verifyPassword,
isPasswordHash,
} from "../middleware/auth.js";

import {
  users,
  donors,
  hospitals,
  pharmacies,
  bloodCenters,
  saveStore,
} from "../data/store.js";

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
  (req, res) => {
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

    if (
      users.find(
        (u) =>
          u.email.toLowerCase() ===
          cleanEmail
      )
    ) {
      return res.status(409).json({
        error:
          "يوجد حساب بهذا البريد الإلكتروني بالفعل",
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
        u.email.toLowerCase() ===
        cleanEmail
    );

    if (
      !found ||
      !verifyPassword(
        found.password,
        password
      )
    ) {
      return res.status(401).json({
        error:
          "البريد الإلكتروني أو كلمة المرور غير صحيحة",
      });
    }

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
