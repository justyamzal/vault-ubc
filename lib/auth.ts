// lib/auth.ts
import { hash, compare } from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { NextRequest } from 'next/server';

// Secret key untuk JWT (WAJIB disimpan di .env.local untuk production!)
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'your-super-secret-key-change-this-in-production');

// ==========================================
// 🔒 Password Hashing Functions
// ==========================================

/**
 * Hash password menggunakan bcrypt
 * @param password - Password plain text
 * @returns Hashed password
 */
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 10; // Semakin tinggi, semakin aman tapi lambat
  return await hash(password, saltRounds);
}

/**
 * Verify password terhadap hash
 * @param password - Password plain text
 * @param hashedPassword - Hashed password dari database
 * @returns true jika cocok, false jika tidak
 */
export async function verifyPassword(password: string, hashedPassword: string): Promise<boolean> {
  return await compare(password, hashedPassword);
}

// ==========================================
// 🎫 JWT Token Functions
// ==========================================

/**
 * Generate JWT token untuk user yang login
 * @param userId - ID user dari database
 * @param email - Email user
 * @returns JWT token string
 */
export async function generateToken(userId: string, email: string): Promise<string> {
  const token = await new SignJWT({ 
    userId, 
    email,
    iat: Date.now(),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d') // Token valid selama 7 hari
    .sign(JWT_SECRET);

  return token;
}

/**
 * Verify JWT token dan extract user data
 * @param token - JWT token string
 * @returns Object { userId, email } jika valid, null jika invalid
 */
export async function verifyToken(token: string): Promise<{ userId: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    
    return {
      userId: payload.userId as string,
      email: payload.email as string,
    };
  } catch (error) {
    console.error('[JWT Verify Error]', error);
    return null;
  }
}

/**
 * Extract token dari request header
 * @param req - NextRequest object
 * @returns Token string atau null jika tidak ada
 */
export function extractTokenFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get('authorization');
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  return authHeader.substring(7); // Hapus "Bearer " prefix
}

/**
 * Get current user dari request (verify token dan return user data)
 * @param req - NextRequest object
 * @returns User data { userId, email } atau null jika tidak authenticated
 */
export async function getCurrentUser(req: NextRequest): Promise<{ userId: string; email: string } | null> {
  const token = extractTokenFromRequest(req);
  
  if (!token) {
    return null;
  }

  return await verifyToken(token);
}