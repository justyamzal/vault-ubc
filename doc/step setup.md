# 1. Buat project Next.js baru (kosongkan dulu jika ada folder lama)
npx create-next-app@latest mvault --typescript --tailwind --app --no-src-dir --no-eslint

# 2. Masuk ke folder project
cd mvault

# 3. Install dependencies inti untuk Backend & Database
npm install @prisma/client prisma
npm install @supabase/supabase-js
npm install groq-sdk
npm install lucide-react sonner

# 4. Inisialisasi Prisma
npx prisma init