'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/app';
import { supabase } from '@/lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const { session, me, toast } = useApp();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (session && me) router.replace('/');
  }, [session, me, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    const sb = supabase();
    const { error } =
      mode === 'in'
        ? await sb.auth.signInWithPassword({ email, password })
        : await sb.auth.signUp({ email, password, options: { data: { handle: handle.toLowerCase(), display_name: name.trim() } } });
    setBusy(false);
    if (error) {
      setErr(error.message === 'Invalid login credentials' ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : error.message);
      return;
    }
    toast(mode === 'in' ? 'ยินดีต้อนรับกลับมา' : 'สมัครเรียบร้อย มาเขียนรีวิวแรกกัน');
  }

  return (
    <div className="auth">
      <h1>{mode === 'in' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}</h1>
      <p className="hint">รีวิวมัทฉะ จัด tier list และแชร์การ์ดไปอวดเพื่อน</p>
      <div className="seg">
        <button type="button" className={mode === 'in' ? 'on' : ''} onClick={() => setMode('in')}>
          เข้าสู่ระบบ
        </button>
        <button type="button" className={mode === 'up' ? 'on' : ''} onClick={() => setMode('up')}>
          สมัครใหม่
        </button>
      </div>
      <form className="fs" onSubmit={submit}>
        {mode === 'up' && (
          <>
            <label>
              ชื่อที่แสดง
              <input className="in" required maxLength={40} value={name} onChange={(e) => setName(e.target.value)} autoComplete="nickname" />
            </label>
            <label>
              ชื่อผู้ใช้ (@handle)
              <input
                className="in"
                required
                pattern="[a-zA-Z0-9._]{3,24}"
                title="ตัวอักษรอังกฤษ ตัวเลข จุด หรือขีดล่าง 3–24 ตัว"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                autoCapitalize="none"
                placeholder="matcha.lover"
              />
            </label>
          </>
        )}
        <label>
          อีเมล
          <input className="in" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </label>
        <label>
          รหัสผ่าน
          <input className="in" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} />
        </label>
        {err && <p className="err">{err}</p>}
        <button className="btn pri" type="submit" disabled={busy}>
          {busy ? 'รอสักครู่…' : mode === 'in' ? 'เข้าสู่ระบบ' : 'สมัครและเริ่มรีวิว'}
        </button>
      </form>
    </div>
  );
}
