import type { Review } from './types';

type Rs = Pick<Review, 'name' | 'drink' | 'kind'>[];

export const BADGES: { name: string; goal: string; earned: (rs: Rs) => boolean }[] = [
  { name: 'รีวิวแรก', goal: 'เขียนรีวิวแรก', earned: (rs) => rs.length >= 1 },
  { name: 'นักตระเวน', goal: 'ลอง 5 ร้านหรือผงขึ้นไป', earned: (rs) => new Set(rs.map((r) => r.name.trim().toLowerCase())).size >= 5 },
  { name: 'สายเพียว', goal: 'รีวิวอุสึฉะหรือโคอิฉะ 2 แก้ว', earned: (rs) => rs.filter((r) => r.drink === 'usucha' || r.drink === 'koicha').length >= 2 },
  { name: 'สายสตรอว์เบอร์รี่', goal: 'รีวิวสตรอว์เบอร์รี่มัทฉะ', earned: (rs) => rs.some((r) => r.drink === 'strawberry') },
  { name: 'นักชงเอง', goal: 'รีวิวผงมัทฉะ 2 ตัว', earned: (rs) => rs.filter((r) => r.kind === 'powder').length >= 2 },
  { name: 'ทีมคั่ว', goal: 'รีวิวโฮจิฉะ', earned: (rs) => rs.some((r) => r.drink === 'hojicha') },
  { name: 'ตัวจริง', goal: 'รีวิวครบ 10 แก้ว', earned: (rs) => rs.length >= 10 },
];
