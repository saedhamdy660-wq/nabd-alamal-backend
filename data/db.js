// ============================================================
// طبقة التخزين: PostgreSQL بدل ملف data/db.json
// ============================================================
// كل مجموعة (users, donors, ...) لها جدول واحد:
//   key  : مفتاح الصف (id العنصر)
//   pos  : ترتيب العنصر داخل المصفوفة
//   doc  : العنصر نفسه كـ JSONB
// القراءة بترجع نفس شكل db.json بالظبط، فباقي الكود ما اتغيرش.

import pg from "pg";

const { Pool } = pg;

let pool = null;

function getPool() {
  const connectionString =
    process.env.DATABASE_URL;

  if (
    !connectionString ||
    !connectionString.trim()
  ) {
    throw new Error(
      "DATABASE_URL is not set. Add the Neon connection string to the environment variables."
    );
  }

  if (!pool) {
    pool = new Pool({
      connectionString,
      ssl: {
        rejectUnauthorized: false,
      },
      max: 5,
    });

    pool.on("error", (error) => {
      console.error(
        "Postgres pool error:",
        error.message
      );
    });
  }

  return pool;
}

function tableName(collection) {
  return (
    "wahib_" +
    String(collection)
      .replace(/[^a-z0-9_]/gi, "")
      .toLowerCase()
  );
}

// ============================================================
// إنشاء الجداول تلقائيًا عند التشغيل
// ============================================================

export async function initSchema(
  collections
) {
  const client = await getPool().connect();

  try {
    for (const name of collections) {
      await client.query(
        `CREATE TABLE IF NOT EXISTS ${tableName(
          name
        )} (
          key text PRIMARY KEY,
          pos integer NOT NULL,
          doc jsonb NOT NULL
        )`
      );
    }
  } finally {
    client.release();
  }
}

// ============================================================
// قراءة كل البيانات
// ============================================================

export async function readAll(
  collections
) {
  const data = {};

  for (const name of collections) {
    const result = await getPool().query(
      `SELECT doc FROM ${tableName(
        name
      )} ORDER BY pos ASC`
    );

    data[name] = result.rows.map(
      (row) => row.doc
    );
  }

  return data;
}

// ============================================================
// هل قاعدة البيانات فاضية؟ (أول تشغيل)
// ============================================================

export async function isEmptyDatabase(
  collections
) {
  for (const name of collections) {
    const result = await getPool().query(
      `SELECT 1 FROM ${tableName(
        name
      )} LIMIT 1`
    );

    if (result.rows.length > 0) {
      return false;
    }
  }

  return true;
}

// ============================================================
// كتابة كل البيانات
// ============================================================

function keyOf(item, index) {
  if (item && typeof item === "object") {
    const fields = [
      "id",
      "_id",
      "email",
      "phone",
    ];

    for (const field of fields) {
      const value = item[field];

      if (
        value !== undefined &&
        value !== null &&
        String(value).trim() !== ""
      ) {
        return String(value);
      }
    }
  }

  return "pos:" + index;
}

export async function writeAll(
  collections,
  data
) {
  const client = await getPool().connect();

  try {
    await client.query("BEGIN");

    for (const name of collections) {
      const list = Array.isArray(data[name])
        ? data[name]
        : [];

      const keys = [];

      for (
        let index = 0;
        index < list.length;
        index += 1
      ) {
        const key = keyOf(
          list[index],
          index
        );

        keys.push(key);

        await client.query(
          `INSERT INTO ${tableName(
            name
          )} (key, pos, doc)
           VALUES ($1, $2, $3)
           ON CONFLICT (key) DO UPDATE
           SET pos = EXCLUDED.pos,
               doc = EXCLUDED.doc`,
          [
            key,
            index,
            JSON.stringify(list[index]),
          ]
        );
      }

      await client.query(
        `DELETE FROM ${tableName(
          name
        )} WHERE NOT (key = ANY($1::text[]))`,
        [keys]
      );
    }

    await client.query("COMMIT");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      // تجاهل: الاتصال نفسه ممكن يكون اتقطع
    }

    throw error;
  } finally {
    client.release();
  }
}

// ============================================================
// حجز الإيميلات: يمنع إنشاء حسابين بنفس الإيميل
// ============================================================
// جدول مستقل عن COLLECTIONS عن قصد: مش بيمسحه saveStore،
// و PRIMARY KEY بتخلي الحجز نفسه هو الحكم بين نسختين شغالين
// في نفس الوقت.

export async function initEmailClaims() {
  await getPool().query(
    `CREATE TABLE IF NOT EXISTS wahib_email_claims (
      key text PRIMARY KEY,
      claimed_at timestamptz NOT NULL DEFAULT now()
    )`
  );
}

export async function seedEmailClaims(emails) {
  const list = Array.isArray(emails)
    ? emails.filter(Boolean)
    : [];

  if (list.length === 0) {
    return;
  }

  await getPool().query(
    `INSERT INTO wahib_email_claims (key)
     SELECT unnest($1::text[])
     ON CONFLICT (key) DO NOTHING`,
    [list]
  );
}

export async function claimEmail(email) {
  const key = String(email || "")
    .trim()
    .toLowerCase();

  if (!key) {
    return false;
  }

  const result = await getPool().query(
    `INSERT INTO wahib_email_claims (key)
     VALUES ($1)
     ON CONFLICT (key) DO NOTHING
     RETURNING key`,
    [key]
  );

  return result.rowCount > 0;
}

export async function releaseEmail(email) {
  const key = String(email || "")
    .trim()
    .toLowerCase();

  if (!key) {
    return;
  }

  await getPool().query(
    `DELETE FROM wahib_email_claims WHERE key = $1`,
    [key]
  );
}
