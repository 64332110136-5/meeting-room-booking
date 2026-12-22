import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isPublicRoute =
    pathname.startsWith('/public') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/api');

  // ยังไม่เข้าสู่ระบบ -> เปิดหน้าแรก (/) ให้ส่งไปหน้าผู้เยี่ยมชม (/public)
  if (!user && pathname === '/') {
    const url = request.nextUrl.clone();
    url.pathname = '/public';
    return NextResponse.redirect(url);
  }

  // ยังไม่เข้าสู่ระบบ -> พยายามเข้าหน้าสมาชิก/แอดมิน ให้ส่งไปหน้าผู้เยี่ยมชม (/public)
  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone();
    url.pathname = '/public';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
};