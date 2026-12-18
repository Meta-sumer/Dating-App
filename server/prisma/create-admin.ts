/**
 * Creates or updates a console operator.
 *
 *   npx tsx prisma/create-admin.ts you@example.com 'a good password' 'Your Name' ADMIN
 *
 * Kept out of `seed.ts` on purpose: seeding is for demo data and is re-run
 * freely, while this writes a credential and should be a deliberate act.
 */
import { prisma } from '../src/lib/prisma';
import { hashAdminPassword } from '../src/services/admin.service';

async function main() {
  const [email, password, name = 'Admin', role = 'ADMIN'] = process.argv.slice(2);

  if (!email || !password) {
    console.error("Usage: tsx prisma/create-admin.ts <email> <password> [name] [MODERATOR|ADMIN]");
    process.exitCode = 1;
    return;
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters.');
    process.exitCode = 1;
    return;
  }
  if (role !== 'ADMIN' && role !== 'MODERATOR') {
    console.error('Role must be ADMIN or MODERATOR.');
    process.exitCode = 1;
    return;
  }

  const passwordHash = await hashAdminPassword(password);
  const normalised = email.trim().toLowerCase();

  const admin = await prisma.adminUser.upsert({
    where: { email: normalised },
    create: { email: normalised, passwordHash, name, role },
    // Re-running resets the password, which is how a locked-out admin recovers.
    update: { passwordHash, name, role, isActive: true },
    select: { id: true, email: true, name: true, role: true },
  });

  console.log(`Ready: ${admin.email} (${admin.role})`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
