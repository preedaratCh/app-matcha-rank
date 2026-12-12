import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="empty">
      ไม่พบหน้านี้ อาจถูกลบไปแล้ว
      <br />
      <Link className="btn pri" href="/">
        กลับไปที่ฟีด
      </Link>
    </div>
  );
}
