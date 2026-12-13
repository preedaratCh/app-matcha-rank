import Link from 'next/link';
import { Icon } from '@/components/ui';

export default function NotFound() {
  return (
    <div className="empty rise">
      <b>ไม่พบหน้านี้</b>
      <span>หน้านี้อาจถูกลบหรือย้ายไปแล้ว</span>
      <Link className="btn pri" href="/">
        <Icon name="home" />
        กลับไปที่ฟีด
      </Link>
    </div>
  );
}
