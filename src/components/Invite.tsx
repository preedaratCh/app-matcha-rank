'use client';

import { INVITE_COOKIE } from '@/lib/invite';
import { siteUrl } from '@/lib/format';
import { useApp } from './app';
import { useT } from './i18n';
import { Icon } from './ui';

/** Shares the signed-in person's invite link, or copies it where sharing is not offered. */
export function InviteButton({ className = 'btn outline' }: { className?: string }) {
  const { me, toast } = useApp();
  const { t } = useT();
  if (!me) return null;

  async function invite() {
    const url = `${siteUrl()}/i/${me!.handle}`;
    if (navigator.share) {
      try {
        return await navigator.share({ text: t.invite.text, url });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${t.invite.text} ${url}`);
      toast(t.invite.copied);
    } catch {
      toast(t.invite.failed);
    }
  }

  return (
    <button className={className} type="button" onClick={invite} title={t.invite.hint}>
      <Icon name="hand" />
      {t.invite.button}
    </button>
  );
}

/** The handle of whoever sent the invite link this browser opened, if any. */
export function inviterHandle(): string | null {
  if (typeof document === 'undefined') return null;
  return new RegExp(`(?:^|;\\s*)${INVITE_COOKIE}=([a-z0-9._]{3,24})(?:;|$)`).exec(document.cookie)?.[1] ?? null;
}
