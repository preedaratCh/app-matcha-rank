// Seeds the LOCAL Supabase stack with demo users, reviews, likes, comments and follows.
// Run after `npx supabase start` (or `npm run db:reset`):  npm run seed
// Refuses to run against anything other than a local address.
import { execSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

// Local demo accounts only. Sign in as you@matcha.test with this password to try the app.
const DEMO_PASSWORD = 'matcha-demo-1234';

const env = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8' })
    .split('\n')
    .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const url = env.API_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url)) throw new Error(`Not a local Supabase: ${url}`);
const db = createClient(url, env.SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const USERS = [
  ['you', 'คุณ', 'you.matcha', 'สายลาเต้ เริ่มหัดตีฟองเอง', 340],
  ['mint', 'มิ้นท์', 'mintmatcha', 'ตระเวนร้านมัทฉะทุกเสาร์อาทิตย์', 95],
  ['lin', 'ลิน', 'latte.lin', 'ชอบเมนูสีสวย ถ่ายรูปขึ้น', 20],
  ['ploy', 'พลอย', 'tea.ploy', 'สายเพียว อุสึฉะคือชีวิต', 200],
  ['boss', 'บอส', 'boss.drinks', 'กาแฟเช้า มัทฉะบ่าย', 265],
  ['nam', 'น้ำ', 'nam.chaa', 'ชงเองที่บ้าน รีวิวผงทุกตัวที่ซื้อ', 160],
  ['jj', 'เจเจ', 'jj.sip', 'งบน้อยแต่อยากกินของดี', 45],
];

const R = (u, kind, name, menu, drink, price, link, s, body, tier, ago, x) => ({ u, kind, name, menu, drink, price, link, s, body, tier, ago, ...x });
const REVIEWS = [
  R('mint', 'cafe', 'Kumo Matcha Bar', 'Iced matcha latte (Uji)', 'latte', 145, 'https://maps.google.com/?q=Kumo+Matcha+Bar', [4.5, 4, 4.5, 5, 3.5], 'ฟองนุ่ม อูมามิชัด ไม่ขมปลาย แต่ราคาแรงไปนิด', null, 2, { sweet: 25, milk: 'นมโอ๊ต', tags: ['ครีมมี่', 'อูมามิ', 'ฟองนุ่ม'], vibe: 4.5 }),
  R('lin', 'cafe', 'บ้านชาเขียวริมคลอง', 'Strawberry matcha', 'strawberry', 95, 'https://instagram.com/', [3.5, 3, 3.5, 5, 4.5], 'สตรอว์เบอร์รี่โฮมเมดหวานอมเปรี้ยว ถ่ายรูปขึ้นมาก', null, 5, { sweet: 50, milk: 'นมวัว', tags: ['ถ่ายรูปสวย', 'หวานกำลังดี'], vibe: 5 }),
  R('ploy', 'cafe', 'Shizuku Tea House', 'Usucha + วากาชิ', 'usucha', 180, 'https://maps.google.com/?q=Shizuku+Tea+House', [5, 4.5, 5, 4.5, 3], 'ตีฟองเนียนมาก รสสะอาด สายเพียวต้องลอง', null, 9, { sweet: 0, milk: 'ไม่ใส่นม', tags: ['อูมามิ', 'ฟองนุ่ม', 'หอมหญ้า'], vibe: 4 }),
  R('mint', 'powder', 'Midori Ceremonial No.1', 'ผง 30 g ชงเอง', 'powder', 690, 'https://shopee.co.th/', [4.5, 4, 4.5, 5, 3.5], 'ร่อนก่อนตีแล้วฟองขึ้นง่าย สีเขียวสด', null, 14, { sweet: 0, milk: 'ไม่ใส่นม', tags: ['หอมหญ้า', 'อูมามิ'], grade: 'Ceremonial' }),
  R('boss', 'cafe', 'Green Hour Café', 'Dirty matcha', 'dirty', 120, null, [3.5, 4.5, 4, 3.5, 4], 'กาแฟกับมัทฉะไม่ตีกัน ตื่นทั้งวัน', null, 20, { sweet: 25, milk: 'นมวัว', tags: ['เข้มข้น', 'นั่งทำงานได้'], vibe: 4 }),
  R('nam', 'cafe', 'Hanare Matcha', 'Koicha', 'koicha', 260, 'https://maps.google.com/?q=Hanare+Matcha', [5, 5, 4.5, 4, 2.5], 'เข้มข้นแบบหนืด ไม่ขม แต่แก้วเล็กมาก', null, 26, { sweet: 0, milk: 'ไม่ใส่นม', tags: ['เข้มข้น', 'อูมามิ'], vibe: 4.5 }),
  R('jj', 'cafe', 'Sunny Side Kiosk', 'Coco matcha', 'coconut', 75, null, [3, 2.5, 3.5, 3.5, 5], 'ถูกและดี กินได้ทุกวันทำงาน', null, 30, { sweet: 75, milk: 'นมมะพร้าว', tags: ['คุ้มราคา', 'หวานไป'], vibe: 2.5 }),
  R('lin', 'cafe', 'Hikari Roastery', 'Iced hojicha latte', 'hojicha', 110, null, [4, 3.5, 5, 3.5, 4], 'หอมคั่วเหมือนคาราเมล ไม่ขม สายไม่ชอบชาเขียวก็กินได้', null, 33, { sweet: 25, milk: 'นมวัว', tags: ['นัตตี้', 'ครีมมี่'], vibe: 4 }),
  R('boss', 'cafe', 'Green Hour Café', 'Yuzu matcha sparkling', 'yuzu', 130, null, [3.5, 3.5, 4.5, 4.5, 3.5], 'เปรี้ยวสดชื่น ซ่าๆ เหมาะกับหน้าร้อนมาก', null, 36, { sweet: 50, milk: 'ไม่ใส่นม', tags: ['สดชื่น', 'ถ่ายรูปสวย'], vibe: 4 }),
  R('ploy', 'powder', 'Hoshino Latte Grade', 'ผง 100 g ชงเอง', 'powder', 420, 'https://lazada.co.th/', [3.5, 4, 3.5, 4, 4.5], 'เหมาะทำลาเต้ ใส่นมแล้วยังเขียวชัด', null, 40, { sweet: 25, milk: 'นมโอ๊ต', tags: ['ครีมมี่', 'คุ้มราคา'], grade: 'Premium' }),
  R('you', 'cafe', 'Kumo Matcha Bar', 'Iced matcha latte', 'latte', 145, 'https://maps.google.com/?q=Kumo+Matcha+Bar', [4.5, 4, 4.5, 5, 3.5], 'แก้วประจำ ไม่เคยผิดหวัง', 'S', 50, { sweet: 25, milk: 'นมโอ๊ต', tags: ['ครีมมี่', 'ฟองนุ่ม'], vibe: 4.5 }),
  R('you', 'cafe', 'Shizuku Tea House', 'Usucha', 'usucha', 180, null, [5, 4.5, 5, 4.5, 3], 'ฟองดีที่สุดที่เคยกิน', 'S', 70, { sweet: 0, milk: 'ไม่ใส่นม', tags: ['อูมามิ'], vibe: 4 }),
  R('you', 'cafe', 'บ้านชาเขียวริมคลอง', 'Strawberry matcha', 'strawberry', 95, null, [3.5, 3, 4, 5, 4.5], 'สวยและอร่อย', 'A', 90, { sweet: 50, milk: 'นมวัว', tags: ['ถ่ายรูปสวย'], vibe: 5 }),
  R('you', 'powder', 'Midori Ceremonial No.1', 'ผงชงเอง', 'powder', 690, null, [4.5, 4, 4.5, 5, 3], 'ใช้ชงที่บ้านทุกเช้า', 'A', 120, { sweet: 0, milk: 'ไม่ใส่นม', tags: ['หอมหญ้า'], grade: 'Ceremonial' }),
  R('you', 'cafe', 'Green Hour Café', 'Dirty matcha', 'dirty', 120, null, [3.5, 4, 3.5, 3, 4], 'กาแฟนำไปหน่อย', 'B', 150, { sweet: 25, milk: 'นมวัว', tags: ['เข้มข้น'], vibe: 4 }),
  R('you', 'cafe', 'Sunny Side Kiosk', 'Coco matcha', 'coconut', 75, null, [3, 2, 3, 3, 5], 'หวานไป แต่ถูก', 'C', 200, { sweet: 75, milk: 'นมมะพร้าว', tags: ['หวานไป', 'คุ้มราคา'], vibe: 2.5 }),
  R('you', 'cafe', 'Hanare Matcha', 'Koicha', 'koicha', 260, null, [5, 5, 4.5, 4, 2.5], 'ยังไม่แน่ใจว่าชอบ', null, 220, { sweet: 0, milk: 'ไม่ใส่นม', tags: ['เข้มข้น'], vibe: 4.5 }),
];
const COMMENTS = [
  [0, 'lin', 'ร้านนี้ต้องไปให้ได้!'], [0, 'ploy', 'ลองสั่งหวาน 25% ดีมาก'],
  [1, 'jj', 'สีสวยมาก ถ่ายรูปขึ้นจริง'],
  [2, 'nam', 'ชอบที่นี่เหมือนกัน ฟองดีจริง'], [2, 'mint', 'รอบหน้าไปด้วยกัน'],
  [5, 'ploy', 'โคอิฉะที่นี่ดีที่สุดในเมืองแล้ว'],
];
const FOLLOWS = [['you', 'mint'], ['you', 'ploy'], ['mint', 'ploy'], ['lin', 'mint'], ['ploy', 'nam'], ['jj', 'lin'], ['boss', 'you'], ['nam', 'you']];

const must = ({ error, data }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};

const ids = {};
for (const [key, name, handle, bio, hue] of USERS) {
  const email = `${key}@matcha.test`;
  const existing = must(await db.auth.admin.listUsers({ perPage: 200 }), 'list users').users.find((u) => u.email === email);
  const user = existing ?? must(await db.auth.admin.createUser({ email, password: DEMO_PASSWORD, email_confirm: true, user_metadata: { handle, display_name: name } }), `create ${email}`).user;
  ids[key] = user.id;
  must(await db.from('profiles').update({ handle, display_name: name, bio, hue }).eq('id', user.id), `profile ${handle}`);
}

const userIds = Object.values(ids);
must(await db.from('reviews').delete().in('user_id', userIds), 'clear reviews');
must(await db.from('follows').delete().in('follower_id', userIds), 'clear follows');

const now = Date.now();
const rows = REVIEWS.map((r) => ({
  user_id: ids[r.u], kind: r.kind, name: r.name, menu: r.menu, drink: r.drink, price: r.price, link: r.link,
  umami: r.s[0], strong: r.s[1], aroma: r.s[2], color: r.s[3], value: r.s[4],
  vibe: r.vibe ?? null, sweet: r.sweet ?? null, milk: r.milk ?? '', grade: r.grade ?? '', tags: r.tags ?? [],
  body: r.body, tier: r.tier, created_at: new Date(now - r.ago * 3600e3).toISOString(),
}));
const inserted = must(await db.from('reviews').insert(rows).select('id, user_id, created_at, umami, strong, aroma, color, value'), 'insert reviews')
  .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

const likes = [];
inserted.forEach((r, i) => {
  userIds.forEach((u, j) => { if (u !== r.user_id && (i + j) % 3 !== 0) likes.push({ user_id: u, review_id: r.id }); });
});
must(await db.from('likes').insert(likes), 'insert likes');
must(await db.from('comments').insert(COMMENTS.map(([i, u, body], k) => ({ review_id: inserted[i].id, user_id: ids[u], body, created_at: new Date(now - (i * 3 + 1 - k * 0.1) * 3600e3).toISOString() }))), 'insert comments');
must(await db.from('follows').insert(FOLLOWS.map(([a, b]) => ({ follower_id: ids[a], followee_id: ids[b] }))), 'insert follows');

const avg = (r) => (r.umami + r.strong + r.aroma + r.color + r.value) / 5;
const mine = inserted.filter((r) => r.user_id === ids.you).sort((a, b) => avg(b) - avg(a));
must(await db.from('top_lists').upsert([
  { user_id: ids.you, n: 3, review_ids: mine.slice(0, 3).map((r) => r.id) },
  { user_id: ids.you, n: 5, review_ids: mine.slice(0, 5).map((r) => r.id) },
]), 'top lists');

console.log(`Seeded ${USERS.length} users, ${inserted.length} reviews, ${likes.length} likes. Demo login: you@matcha.test`);
