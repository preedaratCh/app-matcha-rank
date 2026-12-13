import Link from 'next/link';
import { Icon } from '@/components/ui';
import { serverLang } from '@/lib/lang.server';

export default async function NotFound() {
  const { t } = await serverLang();
  return (
    <div className="empty rise">
      <b>{t.notFound.title}</b>
      <span>{t.notFound.sub}</span>
      <Link className="btn pri" href="/">
        <Icon name="home" />
        {t.notFound.back}
      </Link>
    </div>
  );
}
