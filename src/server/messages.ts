import 'server-only';
import { LANG_COOKIE, asLang } from '@/lib/i18n';

/**
 * Error messages are written in Thai where they are thrown; this gives their English.
 * Unknown text falls through unchanged, so a missing entry shows Thai rather than nothing.
 */
const EXACT: Record<string, string> = {
  คำขอนี้มาจากเว็บอื่น: 'This request came from another site.',
  'ระบบขัดข้อง ลองใหม่อีกครั้ง': 'Something went wrong. Please try again.',
  ข้อมูลไม่ถูกต้อง: 'Something in the request isn’t right.',
  ไม่พบข้อมูล: 'Not found.',
  'ยังเข้าด้วย LINE ไม่ได้ ลองอีกครั้งนะ': 'Couldn’t sign in with LINE. Please try again.',
  ไม่พบรีวิว: 'Review not found.',
  แก้ไขได้เฉพาะรีวิวของตัวเอง: 'You can only change your own reviews.',
  เข้าสู่ระบบก่อนนะ: 'Please sign in first.',
  'ลองหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่': 'Too many tries. Please wait 15 minutes.',
  ชื่อผู้ใช้นี้มีคนใช้แล้ว: 'That username is taken.',
  'ชื่อผู้ใช้ใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข จุด หรือขีดล่าง 3–24 ตัว': 'Usernames are 3–24 English letters, numbers, dots or underscores.',
  อีเมลไม่ถูกต้อง: 'That email doesn’t look right.',
  รหัสผ่านไม่ถูกต้อง: 'That password doesn’t look right.',
  'ยังไม่มีบัญชีทดลอง รัน npm run seed ก่อน': 'No demo account yet. Run npm run seed first.',
  อีเมลหรือรหัสผ่านไม่ถูกต้อง: 'Wrong email or password.',
  'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว': 'Passwords need at least 8 characters.',
  อีเมลนี้สมัครไว้แล้ว: 'That email already has an account.',
  ไม่พบคอมเมนต์ของคุณ: 'Comment not found.',
  ติดตามตัวเองไม่ได้: 'You can’t follow yourself.',
  ไม่พบรูป: 'Photo not found.',
  รูปใหญ่เกินไป: 'That photo is too large.',
};

/** Field names used in "<field> is not valid" and "<field> must be n–m characters". */
const FIELD: Record<string, string> = {
  ลิงก์: 'Link',
  ประเภทรีวิว: 'Review type',
  เมนู: 'Drink',
  ความหวาน: 'Sweetness',
  เกรด: 'Grade',
  แท็ก: 'Tag',
  คะแนน: 'Score',
  ชื่อ: 'Name',
  ชื่อเมนู: 'Menu',
  ราคา: 'Price',
  นม: 'Milk',
  รีวิว: 'Review',
  รูป: 'Photo',
  ลิสต์: 'List',
  'tier ': 'Tier',
  อีเมล: 'Email',
  ชื่อที่แสดง: 'Display name',
  แนะนำตัว: 'Bio',
  คอมเมนต์: 'Comment',
};

export function inEnglish(msg: string): string {
  if (EXACT[msg]) return EXACT[msg];
  let m = /^(.+)ต้องยาว (\d+)–(\d+) ตัวอักษร$/.exec(msg);
  if (m) return `${FIELD[m[1]] ?? m[1]} must be ${m[2]}–${m[3]} characters.`;
  m = /^(.+)ไม่ถูกต้อง$/.exec(msg);
  if (m && FIELD[m[1]]) return `${FIELD[m[1]]} isn’t valid.`;
  return msg;
}

/** The message in the language of the visitor who sent `req`. */
export function localize(req: Request, msg: string) {
  const cookie = req.headers.get('cookie') ?? '';
  const lang = asLang(new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=([^;]+)`).exec(cookie)?.[1]);
  return lang === 'th' ? msg : inEnglish(msg);
}
