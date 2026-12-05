import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import {
initSchema,
readAll,
isEmptyDatabase,
writeAll,
initEmailClaims,
seedEmailClaims,
} from "./db.js";

import {
hashPassword,
isPasswordHash,
} from "../middleware/auth.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// db.json لم يعد يُكتب أبدًا.
// يُستخدم مرة واحدة فقط كبيانات أولية لو قاعدة البيانات فاضية.
const SEED_FILE = path.join(__dirname, "db.json");

// ============================================================
// أسماء المجموعات = أسماء الجداول في PostgreSQL
// ============================================================

const COLLECTIONS = [
"users",
"donors",
"bloodRequests",
"bloodCenters",
"bloodDonationAppointments",
"medicines",
"myRequests",
"notifications",
"pharmacies",
"hospitals",
"medicalJoinRequests",
"otpCodes",
];

function readSeed() {
try {
if (!fs.existsSync(SEED_FILE)) {
return null;
}

const raw = fs.readFileSync(
SEED_FILE,
"utf-8"
);

if (!raw.trim()) {
return null;
}

return JSON.parse(raw);
} catch (error) {
console.error(
"Failed to read seed file:",
error.message
);

return null;
}
}

// ============================================================
// المستخدمون
// ============================================================

export const users = [];

// ============================================================
// المتبرعون
// ============================================================

export const donors = [];

// ============================================================
// طلبات الدم
// ============================================================

export const bloodRequests = [];

// ============================================================
// مراكز وبنوك الدم
// ============================================================
// بيانات حقيقية لمراكز وبنوك دم.
// الإحداثيات غير مضافة إلا بعد التحقق منها بشكل مستقل.
// لا نضع إحداثيات وهمية.

// ============================================================

export const bloodCenters = [
// ==========================================================
// الشرقية - 5
// ==========================================================

{
id: "bc-sharqia-001",
name: "المركز الإقليمي لنقل الدم بالزقازيق",
type: "مركز إقليمي لنقل الدم",
governorate: "الشرقية",
city: "الزقازيق",
address:
"مساكن الأحرار طريق بلبيس العاشر، داخل مستشفى الأحرار التعليمي",
phone: "0552380742",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-sharqia-002",
name: "بنك دم مستشفى منيا القمح المركزي",
type: "بنك دم",
governorate: "الشرقية",
city: "منيا القمح",
address: "مستشفى منيا القمح المركزي",
phone: "0553660049",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-sharqia-003",
name: "بنك دم مستشفى أبوحماد",
type: "بنك دم",
governorate: "الشرقية",
city: "أبوحماد",
address: "مستشفى أبوحماد",
phone: "0553400257",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "مديرية الشؤون الصحية بالشرقية",
},

{
id: "bc-sharqia-004",
name: "بنك دم مستشفى أبو كبير",
type: "بنك دم",
governorate: "الشرقية",
city: "أبو كبير",
address: "مستشفى أبو كبير",
phone: "0553510137",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "مديرية الشؤون الصحية بالشرقية",
},

{
id: "bc-sharqia-005",
name: "بنك دم مستشفى كفر صقر",
type: "بنك دم",
governorate: "الشرقية",
city: "كفر صقر",
address: "مستشفى كفر صقر",
phone: "0553986088",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "مديرية الشؤون الصحية بالشرقية",
},

// ==========================================================
// القاهرة - 5
// ==========================================================

{
id: "bc-cairo-001",
name: "بنك دم شبرا العام",
type: "بنك دم",
governorate: "القاهرة",
city: "شبرا",
address:
"76 شارع المستشفى - شبرا، داخل مستشفى شبرا العام",
phone: "0222352325",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-cairo-002",
name: "بنك دم المنيرة",
type: "بنك دم",
governorate: "القاهرة",
city: "السيدة زينب",
address:
"2 شارع نوبار - السيدة زينب، داخل مستشفى المنيرة العام",
phone: "0223910230",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-cairo-003",
name: "بنك دم منشية البكري",
type: "بنك دم",
governorate: "القاهرة",
city: "منشية البكري",
address:
"شارع جسر السويس، داخل مستشفى منشية البكري العام",
phone: "0222580946",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-cairo-004",
name: "بنك دم دار السلام المركزي",
type: "بنك دم",
governorate: "القاهرة",
city: "دار السلام",
address:
"987 شارع كورنيش النيل - الملك الصالح، داخل مستشفى دار السلام العام",
phone: "0222367769",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-cairo-005",
name: "بنك دم الخازندارة",
type: "بنك دم",
governorate: "القاهرة",
city: "شبرا",
address:
"3 شارع شيبان - شبرا، داخل مستشفى الخازندارة العام",
phone: "0222057593",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

// ==========================================================
// القليوبية - 5
// ==========================================================

{
id: "bc-qalyubia-001",
name: "المركز الإقليمي لنقل الدم ببنها",
type: "مركز إقليمي لنقل الدم",
governorate: "القليوبية",
city: "بنها",
address:
"أمام مستشفى بنها العام، أعلى مبنى الإسعاف",
phone: "0132530179",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "خدمات نقل الدم القومية",
},

{
id: "bc-qalyubia-002",
name: "بنك دم مستشفى كفر شكر المركزي",
type: "بنك دم",
governorate: "القليوبية",
city: "كفر شكر",
address: "كفر شكر - ميت الدريج",
phone: "0132520057",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "دليل بنوك الدم بالقليوبية",
},

{
id: "bc-qalyubia-003",
name: "بنك دم مستشفى ناصر العام",
type: "بنك دم",
governorate: "القليوبية",
city: "شبرا الخيمة",
address:
"شبرا غرب - شارع نوبار - خلف كرستال عصفور",
phone: "0242201468",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "دليل بنوك الدم بالقليوبية",
},

{
id: "bc-qalyubia-004",
name: "بنك دم مستشفى القناطر الخيرية المركزي",
type: "بنك دم",
governorate: "القليوبية",
city: "القناطر الخيرية",
address:
"امتداد شارع سور نادي القناطر الخيرية، بجوار مركز صحة الأسرة",
phone: "0242188148",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "دليل بنوك الدم بالقليوبية",
},

{
id: "bc-qalyubia-005",
name: "بنك دم مستشفى طوخ المركزي",
type: "بنك دم",
governorate: "القليوبية",
city: "طوخ",
address:
"طوخ - شارع البطل أحمد عبدالعزيز",
phone: "0132460004",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "دليل بنوك الدم بالقليوبية",
},

// ==========================================================
// محافظات أخرى - 5
// ==========================================================

{
id: "bc-other-001",
name: "المركز الإقليمي لنقل الدم بالإسكندرية",
type: "مركز إقليمي لنقل الدم",
governorate: "الإسكندرية",
city: "الإسكندرية",
address:
"ميدان د. عبد القادر أبو عقادة، مجمع الإسعاف - كوم الدكة",
phone: "033923257",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-other-002",
name: "المركز الإقليمي لنقل الدم بدمنهور",
type: "مركز إقليمي لنقل الدم",
governorate: "البحيرة",
city: "دمنهور",
address:
"شارع الجمهورية - داخل معهد الطب القومي - كفر غزال",
phone: "0453337097",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-other-003",
name: "المركز الإقليمي لنقل الدم بالمنصورة",
type: "مركز إقليمي لنقل الدم",
governorate: "الدقهلية",
city: "المنصورة",
address:
"مجمع الإسعاف - شارع الشيخ حسنين",
phone: "0502266791",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-other-004",
name: "المركز الإقليمي لنقل الدم بطنطا",
type: "مركز إقليمي لنقل الدم",
governorate: "الغربية",
city: "طنطا",
address:
"سيجر - شارع حافظ وهبي",
phone: "0403509575",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},

{
id: "bc-other-005",
name: "المركز الإقليمي لنقل الدم بالإسماعيلية",
type: "مركز إقليمي لنقل الدم",
governorate: "الإسماعيلية",
city: "الإسماعيلية",
address:
"شارع عرايشية مصر - ميدان المطافي",
phone: "0643359306",
lat: null,
lng: null,
workingHours: null,
services: [],
verified: true,
source: "وزارة الصحة والسكان المصرية",
},
];

// ============================================================
// مواعيد التبرع في مراكز وبنوك الدم
// ============================================================

export const bloodDonationAppointments = [];

// ============================================================
// الأدوية
// ============================================================

export const medicines = [
// الأورام
{
id: "m1",
name: "تاموكسيفين 20 مجم",
category: "الأورام",
quantity: "2 علبة",
expiry: "2027-05-10",
donor: "صيدلية الأمل",
distanceKm: 2.1,
pickupLocation: "صيدلية الأمل",
},
{
id: "m2",
name: "ليتروزول 2.5 مجم",
category: "الأورام",
quantity: "1 علبة",
expiry: "2027-03-01",
donor: "صيدلية الرحمة",
distanceKm: 3.0,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m3",
name: "أناستروزول 1 مجم",
category: "الأورام",
quantity: "2 علبة",
expiry: "2027-07-15",
donor: "صيدلية الحياة",
distanceKm: 1.8,
pickupLocation: "صيدلية الحياة",
},
{
id: "m4",
name: "إيماتينيب 400 مجم",
category: "الأورام",
quantity: "1 علبة",
expiry: "2027-09-20",
donor: "صيدلية الأمل",
distanceKm: 2.6,
pickupLocation: "صيدلية الأمل",
},
{
id: "m5",
name: "كابسيتابين 500 مجم",
category: "الأورام",
quantity: "2 علبة",
expiry: "2027-04-12",
donor: "صيدلية الرحمة",
distanceKm: 3.2,
pickupLocation: "صيدلية الرحمة",
},

// الضغط والقلب
{
id: "m6",
name: "أملوديبين 5 مجم",
category: "الضغط والقلب",
quantity: "3 علب",
expiry: "2027-09-15",
donor: "صيدلية الحياة",
distanceKm: 1.8,
pickupLocation: "صيدلية الحياة",
},
{
id: "m7",
name: "أتورفاستاتين 20 مجم",
category: "الضغط والقلب",
quantity: "2 علبة",
expiry: "2027-07-20",
donor: "صيدلية الأمل",
distanceKm: 2.5,
pickupLocation: "صيدلية الأمل",
},
{
id: "m8",
name: "بيسوبرولول 5 مجم",
category: "الضغط والقلب",
quantity: "2 علبة",
expiry: "2027-06-18",
donor: "صيدلية الرحمة",
distanceKm: 2.9,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m9",
name: "لوسارتان 50 مجم",
category: "الضغط والقلب",
quantity: "3 علب",
expiry: "2027-10-11",
donor: "صيدلية الحياة",
distanceKm: 1.4,
pickupLocation: "صيدلية الحياة",
},
{
id: "m10",
name: "أسبرين 100 مجم",
category: "الضغط والقلب",
quantity: "4 علب",
expiry: "2027-08-25",
donor: "صيدلية الأمل",
distanceKm: 2.3,
pickupLocation: "صيدلية الأمل",
},

// السكري
{
id: "m11",
name: "ميتفورمين 500 مجم",
category: "السكري",
quantity: "4 علب",
expiry: "2027-11-01",
donor: "صيدلية الرحمة",
distanceKm: 2.2,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m12",
name: "جليكلازيد 80 مجم",
category: "السكري",
quantity: "2 علبة",
expiry: "2027-04-18",
donor: "صيدلية الحياة",
distanceKm: 1.9,
pickupLocation: "صيدلية الحياة",
},
{
id: "m13",
name: "جليمبيريد 2 مجم",
category: "السكري",
quantity: "2 علبة",
expiry: "2027-08-09",
donor: "صيدلية الأمل",
distanceKm: 2.7,
pickupLocation: "صيدلية الأمل",
},
{
id: "m14",
name: "سيتاجليبتين 100 مجم",
category: "السكري",
quantity: "1 علبة",
expiry: "2027-05-22",
donor: "صيدلية الرحمة",
distanceKm: 3.1,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m15",
name: "داباجليفلوزين 10 مجم",
category: "السكري",
quantity: "2 علبة",
expiry: "2027-12-03",
donor: "صيدلية الحياة",
distanceKm: 1.6,
pickupLocation: "صيدلية الحياة",
},

// الجهاز الهضمي
{
id: "m16",
name: "أوميبرازول 20 مجم",
category: "الجهاز الهضمي",
quantity: "3 علب",
expiry: "2027-06-30",
donor: "صيدلية الأمل",
distanceKm: 2.7,
pickupLocation: "صيدلية الأمل",
},
{
id: "m17",
name: "دومبيريدون 10 مجم",
category: "الجهاز الهضمي",
quantity: "1 علبة",
expiry: "2027-02-14",
donor: "صيدلية الرحمة",
distanceKm: 3.3,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m18",
name: "بانتوبرازول 40 مجم",
category: "الجهاز الهضمي",
quantity: "2 علبة",
expiry: "2027-09-06",
donor: "صيدلية الحياة",
distanceKm: 1.5,
pickupLocation: "صيدلية الحياة",
},
{
id: "m19",
name: "موتيليوم 10 مجم",
category: "الجهاز الهضمي",
quantity: "2 علبة",
expiry: "2027-05-14",
donor: "صيدلية الأمل",
distanceKm: 2.8,
pickupLocation: "صيدلية الأمل",
},
{
id: "m20",
name: "فاموتيدين 20 مجم",
category: "الجهاز الهضمي",
quantity: "3 علب",
expiry: "2027-10-19",
donor: "صيدلية الرحمة",
distanceKm: 3.4,
pickupLocation: "صيدلية الرحمة",
},

// البرد والحساسية
{
id: "m21",
name: "سيتيريزين 10 مجم",
category: "البرد والحساسية",
quantity: "2 علبة",
expiry: "2027-01-25",
donor: "صيدلية الحياة",
distanceKm: 1.4,
pickupLocation: "صيدلية الحياة",
},
{
id: "m22",
name: "بنادول كولد آند فلو",
category: "البرد والحساسية",
quantity: "5 علب",
expiry: "2026-12-20",
donor: "صيدلية الأمل",
distanceKm: 2.0,
pickupLocation: "صيدلية الأمل",
},
{
id: "m23",
name: "لوراتادين 10 مجم",
category: "البرد والحساسية",
quantity: "2 علبة",
expiry: "2027-07-11",
donor: "صيدلية الرحمة",
distanceKm: 2.6,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m24",
name: "كلورفينيرامين 4 مجم",
category: "البرد والحساسية",
quantity: "3 علب",
expiry: "2027-03-28",
donor: "صيدلية الحياة",
distanceKm: 1.9,
pickupLocation: "صيدلية الحياة",
},
{
id: "m25",
name: "أقراص استحلاب للحلق",
category: "البرد والحساسية",
quantity: "4 علب",
expiry: "2027-08-17",
donor: "صيدلية الأمل",
distanceKm: 2.4,
pickupLocation: "صيدلية الأمل",
},

// مسكنات
{
id: "m26",
name: "باراسيتامول 500 مجم",
category: "مسكنات",
quantity: "6 علب",
expiry: "2027-10-05",
donor: "صيدلية الرحمة",
distanceKm: 1.6,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m27",
name: "إيبوبروفين 400 مجم",
category: "مسكنات",
quantity: "3 علب",
expiry: "2027-08-08",
donor: "صيدلية الحياة",
distanceKm: 1.1,
pickupLocation: "صيدلية الحياة",
},
{
id: "m28",
name: "ديكلوفيناك 50 مجم",
category: "مسكنات",
quantity: "2 علبة",
expiry: "2027-06-21",
donor: "صيدلية الأمل",
distanceKm: 2.2,
pickupLocation: "صيدلية الأمل",
},
{
id: "m29",
name: "نابروكسين 250 مجم",
category: "مسكنات",
quantity: "2 علبة",
expiry: "2027-09-13",
donor: "صيدلية الرحمة",
distanceKm: 3.0,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m30",
name: "كيتوبروفين 100 مجم",
category: "مسكنات",
quantity: "1 علبة",
expiry: "2027-04-09",
donor: "صيدلية الحياة",
distanceKm: 1.8,
pickupLocation: "صيدلية الحياة",
},

// المضادات الحيوية
{
id: "m31",
name: "أموكسيسيلين 500 مجم",
category: "المضادات الحيوية",
quantity: "3 علب",
expiry: "2027-08-12",
donor: "صيدلية الحياة",
distanceKm: 1.5,
pickupLocation: "صيدلية الحياة",
},
{
id: "m32",
name: "أزيثروميسين 250 مجم",
category: "المضادات الحيوية",
quantity: "2 علبة",
expiry: "2027-05-27",
donor: "صيدلية الأمل",
distanceKm: 2.4,
pickupLocation: "صيدلية الأمل",
},
{
id: "m33",
name: "أموكسيسيلين/كلافولانات 625 مجم",
category: "المضادات الحيوية",
quantity: "2 علبة",
expiry: "2027-07-04",
donor: "صيدلية الرحمة",
distanceKm: 3.2,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m34",
name: "سيفيكسيم 400 مجم",
category: "المضادات الحيوية",
quantity: "1 علبة",
expiry: "2027-10-16",
donor: "صيدلية الحياة",
distanceKm: 1.7,
pickupLocation: "صيدلية الحياة",
},
{
id: "m35",
name: "كلاريثروميسين 500 مجم",
category: "المضادات الحيوية",
quantity: "2 علبة",
expiry: "2027-03-23",
donor: "صيدلية الأمل",
distanceKm: 2.9,
pickupLocation: "صيدلية الأمل",
},

// الأدوية الجلدية
{
id: "m36",
name: "كريم بيتاميثازون",
category: "الأدوية الجلدية",
quantity: "2 أنبوبة",
expiry: "2027-03-19",
donor: "صيدلية الرحمة",
distanceKm: 2.9,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m37",
name: "كريم فيوسيدين",
category: "الأدوية الجلدية",
quantity: "1 أنبوبة",
expiry: "2027-09-02",
donor: "صيدلية الحياة",
distanceKm: 1.7,
pickupLocation: "صيدلية الحياة",
},
{
id: "m38",
name: "كريم هيدروكورتيزون",
category: "الأدوية الجلدية",
quantity: "2 أنبوبة",
expiry: "2027-06-12",
donor: "صيدلية الأمل",
distanceKm: 2.3,
pickupLocation: "صيدلية الأمل",
},
{
id: "m39",
name: "كريم كلوتريمازول",
category: "الأدوية الجلدية",
quantity: "3 أنابيب",
expiry: "2027-08-29",
donor: "صيدلية الرحمة",
distanceKm: 3.1,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m40",
name: "كريم ميكونازول",
category: "الأدوية الجلدية",
quantity: "2 أنبوبة",
expiry: "2027-11-07",
donor: "صيدلية الحياة",
distanceKm: 1.3,
pickupLocation: "صيدلية الحياة",
},

// الجهاز التنفسي
{
id: "m41",
name: "بخاخ فنتولين (سالبوتامول)",
category: "الجهاز التنفسي",
quantity: "2 بخاخة",
expiry: "2027-06-11",
donor: "صيدلية الأمل",
distanceKm: 2.3,
pickupLocation: "صيدلية الأمل",
},
{
id: "m42",
name: "شراب بروميكسين",
category: "الجهاز التنفسي",
quantity: "3 عبوات",
expiry: "2027-04-30",
donor: "صيدلية الرحمة",
distanceKm: 3.1,
pickupLocation: "صيدلية الرحمة",
},
{
id: "m43",
name: "أمبروكسول 30 مجم",
category: "الجهاز التنفسي",
quantity: "2 علبة",
expiry: "2027-09-18",
donor: "صيدلية الحياة",
distanceKm: 1.9,
pickupLocation: "صيدلية الحياة",
},
{
id: "m44",
name: "بوديزونيد للاستنشاق",
category: "الجهاز التنفسي",
quantity: "1 عبوة",
expiry: "2027-05-31",
donor: "صيدلية الأمل",
distanceKm: 2.7,
pickupLocation: "صيدلية الأمل",
},
{
id: "m45",
name: "مونتيلوكاست 10 مجم",
category: "الجهاز التنفسي",
quantity: "2 علبة",
expiry: "2027-12-15",
donor: "صيدلية الرحمة",
distanceKm: 3.5,
pickupLocation: "صيدلية الرحمة",
},
];

// ============================================================
// طلباتي
// ============================================================

export const myRequests = [];

// ============================================================
// الإشعارات
// ============================================================

export const notifications = [];

// ============================================================
// الصيدليات
// ============================================================

export const pharmacies = [
{
id: "p1",
name: "صيدلية الحياة",
distanceKm: 1.5,
rating: 4.8,
reviews: 124,
lat: 30.048,
lng: 31.238,
},
];

// ============================================================
// المستشفيات
// ============================================================

export const hospitals = [
{
id: "h1",
name: "مستشفى النور التخصصي",
distanceKm: 2.3,
lat: 30.045,
lng: 31.236,
},
{
id: "h2",
name: "مستشفى السلام",
distanceKm: 4.1,
lat: 30.03,
lng: 31.21,
},
{
id: "h3",
name: "مستشفى المدينة",
distanceKm: 6.7,
lat: 30.06,
lng: 31.3,
},
];

// ============================================================
// طلبات انضمام الجهات الطبية
// ============================================================
// الجهات الطبية لا تنشئ نفسها مباشرة.
// الجهة ترسل طلب انضمام، ثم تتم مراجعتها واعتمادها
// قبل إضافتها رسميًا إلى hospitals / pharmacies / bloodCenters.
//
// status:
// pending  = قيد المراجعة
// approved = تمت الموافقة
// rejected = مرفوض
// ============================================================

export const medicalJoinRequests = [];

// ============================================================
// أكواد تأكيد البريد الإلكتروني
// ============================================================
// كود واحد شغال لكل ميل. بنخزن HMAC بس، مش الكود نفسه.
// ============================================================

export const otpCodes = [];

// ============================================================
// الحفظ في db.json
// ============================================================

let saveQueue = Promise.resolve();

export function saveStore() {
const data = {
users,
donors,
bloodRequests,
bloodCenters,
bloodDonationAppointments,
medicines,
myRequests,
notifications,
pharmacies,
hospitals,
medicalJoinRequests,
otpCodes,
};

// الحفظ في PostgreSQL بالتسلسل حتى لا يضيع أي تغيير
saveQueue = saveQueue
.then(() =>
writeAll(COLLECTIONS, data)
)
.catch((error) => {
console.error(
"Failed to save database:",
error
);
});

return saveQueue;
}

// ============================================================
// تحميل البيانات من db.json
// ============================================================

export async function loadStore() {
// الاتصال بقاعدة البيانات شرط أساسي:
// لو فشل، السيرفر يقف بخطأ واضح بدل ما يشتغل بذاكرة فاضية.
await initSchema(COLLECTIONS);

let data = await readAll(COLLECTIONS);

// أول تشغيل فقط: نزرع قاعدة البيانات من db.json القديم
if (await isEmptyDatabase(COLLECTIONS)) {
const seed = readSeed();

if (seed) {
data = seed;

console.log(
"🌱 Seeding Postgres from db.json (first run)"
);
} else {
// لا يوجد ملف بيانات أولية:
// نبدأ بالبيانات المكتوبة داخل هذا الملف نفسه.
data = {};
}
}

try {

// ========================================================
// المستخدمون
// ========================================================

if (Array.isArray(data.users)) {
users.splice(
0,
users.length,
...data.users.filter(
(item) =>
item &&
item.email !== "zizo@example.com" &&
item.name !== "زوزو"
)
);
}

// ========================================================
// حذف حساب تجريبي أُنشئ بالخطأ أثناء الاختبار (مرة واحدة)
// ========================================================

const testAccountIndex = users.findIndex(
  (item) => item && item.id === "u17964109021574796"
);

if (testAccountIndex >= 0) {
  users.splice(testAccountIndex, 1);
  console.log("Removed the accidental test account");
}

// ========================================================
// المتبرعون
// ========================================================

if (Array.isArray(data.donors)) {
donors.splice(
0,
donors.length,
...data.donors.filter(
(item) => item && item.userId
)
);
}

// ========================================================
// طلبات الدم
// ========================================================

if (Array.isArray(data.bloodRequests)) {
bloodRequests.splice(
0,
bloodRequests.length,
...data.bloodRequests.filter(
(item) =>
item &&
(item.requesterId || item.userId)
)
);
}

// ========================================================
// مراكز وبنوك الدم
// ========================================================

if (Array.isArray(data.bloodCenters)) {
bloodCenters.splice(
0,
bloodCenters.length,
...data.bloodCenters
);
}

// ========================================================
// مواعيد التبرع في مراكز وبنوك الدم
// ========================================================

if (
Array.isArray(
data.bloodDonationAppointments
)
) {
bloodDonationAppointments.splice(
0,
bloodDonationAppointments.length,
...data.bloodDonationAppointments.filter(
(item) =>
item &&
item.userId &&
item.centerId &&
item.appointmentDate &&
item.appointmentTime
)
);
}

// ========================================================
// الأدوية
// ========================================================

if (Array.isArray(data.medicines)) {
medicines.splice(
0,
medicines.length,
...data.medicines
);
}

// ========================================================
// طلباتي
// ========================================================

if (Array.isArray(data.myRequests)) {
myRequests.splice(
0,
myRequests.length,
...data.myRequests.filter(
(item) =>
item &&
item.userId
)
);
}

// ========================================================
// الإشعارات
// ========================================================

if (Array.isArray(data.notifications)) {
notifications.splice(
0,
notifications.length,
...data.notifications.filter(
(item) =>
item &&
item.recipientId
)
);
}

// ========================================================
// الصيدليات
// ========================================================

if (Array.isArray(data.pharmacies)) {
pharmacies.splice(
0,
pharmacies.length,
...data.pharmacies
);
}

// ========================================================
// المستشفيات
// ========================================================

if (Array.isArray(data.hospitals)) {
hospitals.splice(
0,
hospitals.length,
...data.hospitals
);
}

// ========================================================
// طلبات انضمام الجهات الطبية
// ========================================================

if (
Array.isArray(
data.medicalJoinRequests
)
) {
medicalJoinRequests.splice(
0,
medicalJoinRequests.length,
...data.medicalJoinRequests.filter(
(item) =>
item &&
item.id &&
[
"hospital",
"pharmacy",
"blood_center",
].includes(
item.type
) &&
item.name &&
[
"pending",
"approved",
"rejected",
].includes(
item.status
)
)
);
}

// ========================================================
// حجز الإيميلات الموجودة
// ========================================================
// كل إيميل عليه حساب بيتحجز مرة واحدة، فمحدش يقدر يعمل
// حساب تاني بنفس الإيميل حتى لو الطلبين جم في نفس اللحظة
// على نسختين مختلفتين من السيرفر.
// ========================================================

try {
await initEmailClaims();

await seedEmailClaims(
users
.map((user) =>
String((user && user.email) || "")
.trim()
.toLowerCase()
)
.filter(Boolean)
);
} catch (error) {
console.error(
"Failed to prepare email claims:",
error.message
);
}

// ========================================================
// أكواد تأكيد البريد
// ========================================================
// الأكواد المنتهية بتتشال وقت التحميل، والباقي بيتقرا
// عشان لو السيرفر عمل restart وهو شغال ما يتلخبطش.
// ========================================================

if (Array.isArray(data.otpCodes)) {
otpCodes.splice(
0,
otpCodes.length,
...data.otpCodes.filter(
(item) =>
item &&
item.id &&
item.email &&
item.codeHash &&
Number(item.expiresAt) > Date.now()
)
);
}

// ========================================================
// ترحيل كلمات المرور القديمة إلى scrypt
// ========================================================

let migratedPasswords = 0;

for (const user of users) {
if (
user &&
typeof user.password === "string" &&
user.password &&
!isPasswordHash(user.password)
) {
user.password =
hashPassword(user.password);

migratedPasswords += 1;
}
}

if (migratedPasswords > 0) {
console.log(
"🔐 Hashed " +
migratedPasswords +
" old plain-text password(s)"
);
}

// ========================================================
// إعادة حفظ البيانات
// ========================================================

await saveStore();

console.log(
"✅ Database loaded and cleaned from Postgres"
);

} catch (error) {
console.error(
"Failed to load database:",
error
);

console.log(
"Using default data instead."
);

}
}

// ============================================================
// تحميل البيانات عند تشغيل السيرفر
// ============================================================

await loadStore();
