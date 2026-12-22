'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export function AuthGuard({
  children,
  requireAdmin = false,
}: {
  children: React.ReactNode;
  requireAdmin?: boolean;
}) {
  const [authorized, setAuthorized] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    let active = true;

    const verifyAccess = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!active) return;

      if (!user) {
        router.replace('/public');
        return;
      }

      if (requireAdmin) {
        const res = await fetch('/api/profile');
        if (!active) return;

        if (!res.ok) {
          router.replace('/');
          return;
        }

        const profile = await res.json();
        if (profile?.role !== 'ADMIN') {
          router.replace('/');
          return;
        }
      }

      setAuthorized(true);
    };

    verifyAccess();
    return () => {
      active = false;
    };
  }, [requireAdmin, router, supabase]);

  if (!authorized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFFDF9] text-sm text-[#8C7A6E]">
        กำลังตรวจสอบสิทธิ์การเข้าใช้งาน...
      </div>
    );
  }

  return <>{children}</>;
}