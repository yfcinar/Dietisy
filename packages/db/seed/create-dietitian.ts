import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Yönetici tarafından bir diyetisyen hesabı oluşturur (kendi ekibindeki diyetisyenler için).
// Bilgiler komut satırına değil ortam değişkenine verilir ki şifre depoya ve shell geçmişine girmesin:
//   DIETITIAN_EMAIL=... DIETITIAN_PASSWORD=... DIETITIAN_FIRST_NAME=... DIETITIAN_LAST_NAME=... pnpm db:create-dietitian
// Varsayılan olarak profil PENDING (onay bekliyor) açılır: yönetici panelinden onaylanır.
// DIETITIAN_VERIFIED=true verilirse VERIFIED açılır (yalnızca kimlik/lisans zaten kontrol edildiyse kullanın).
// Hesap zaten varsa dokunulmaz; şifresini değiştirmek için DIETITIAN_RESET_PASSWORD=true verin.
async function main() {
  const email = process.env.DIETITIAN_EMAIL?.trim().toLowerCase();
  const password = process.env.DIETITIAN_PASSWORD;
  const firstName = process.env.DIETITIAN_FIRST_NAME?.trim();
  const lastName = process.env.DIETITIAN_LAST_NAME?.trim();
  if (!email || !password || !firstName || !lastName) {
    throw new Error("DIETITIAN_EMAIL, DIETITIAN_PASSWORD, DIETITIAN_FIRST_NAME ve DIETITIAN_LAST_NAME zorunlu.");
  }
  // Kayıt formundaki kural: en az 8 karakter, en az bir harf ve bir rakam.
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error("DIETITIAN_PASSWORD en az 8 karakter olmalı ve en az bir harf ile bir rakam içermeli.");
  }
  const verified = process.env.DIETITIAN_VERIFIED === "true";
  const resetPassword = process.env.DIETITIAN_RESET_PASSWORD === "true";

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== "DIETITIAN") {
      throw new Error(`${email} zaten ${existing.role} rolüyle kayıtlı; diyetisyen yapılmadı.`);
    }
    if (!resetPassword) {
      // eslint-disable-next-line no-console
      console.log(`Zaten var, dokunulmadı: ${email} (şifreyi değiştirmek için DIETITIAN_RESET_PASSWORD=true)`);
      return;
    }
    await prisma.user.update({ where: { id: existing.id }, data: { passwordHash: await bcrypt.hash(password, 12), isActive: true } });
    // eslint-disable-next-line no-console
    console.log(`Şifre güncellendi: ${email}`);
    return;
  }

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: "DIETITIAN",
      firstName,
      lastName,
      // Gerçek e-posta doğrulaması yapılmadan "doğrulandı" işaretlenmez; kullanıcı doğrulama bağlantısını kullanır.
      isEmailVerified: false,
      dietitianProfile: { create: { verificationStatus: verified ? "VERIFIED" : "PENDING", specialties: [] } },
    },
    include: { dietitianProfile: true },
  });
  // eslint-disable-next-line no-console
  console.log(`Diyetisyen oluşturuldu: ${user.email} (${user.dietitianProfile?.verificationStatus})`);
}

main()
  .catch((error) => {
    // eslint-disable-next-line no-console
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
