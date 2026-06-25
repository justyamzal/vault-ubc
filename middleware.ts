// middleware.ts
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { verifyToken, extractTokenFromRequest } from '@/lib/auth';

// Routes yang perlu dilindungi (harus login dulu)
const protectedRoutes = [
  '/dashboard',
  '/collections',
  '/api/bookmarks',
  '/api/collections',
];

// Routes yang hanya bisa diakses jika TIDAK login
const authRoutes = [
  '/login',
  '/register',
  '/api/auth/login',
  '/api/auth/register',
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Cek apakah route ini perlu dilindungi
  const isProtectedRoute = protectedRoutes.some(route => 
    pathname.startsWith(route)
  );

  // Cek apakah ini route auth (login/register)
  const isAuthRoute = authRoutes.some(route => 
    pathname.startsWith(route)
  );

  // Extract token dari header
  const token = extractTokenFromRequest(request);

  // Jika tidak ada token
  if (!token) {
    // Jika mencoba akses protected route, redirect ke login
    if (isProtectedRoute) {
      // Untuk API routes, return 401
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { success: false, error: 'Unauthorized. Please login first.' },
          { status: 401 }
        );
      }
      
      // Untuk page routes, redirect ke /login
      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl);
    }

    // Jika tidak ada token dan bukan protected route, lanjutkan
    return NextResponse.next();
  }

  // Jika ada token, verify
  const user = await verifyToken(token);

  if (!user) {
    // Token invalid/expired
    if (isProtectedRoute) {
      if (pathname.startsWith('/api/')) {
        return NextResponse.json(
          { success: false, error: 'Invalid or expired token. Please login again.' },
          { status: 401 }
        );
      }

      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  // Jika user sudah login dan mencoba akses auth routes, redirect ke dashboard
  if (user && isAuthRoute && !pathname.startsWith('/api/')) {
    const dashboardUrl = new URL('/dashboard', request.url);
    return NextResponse.redirect(dashboardUrl);
  }

  // Token valid, lanjutkan request
  return NextResponse.next();
}

// Konfigurasi matcher untuk middleware
export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
};