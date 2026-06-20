import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash('password123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: { email: 'admin@example.com', passwordHash, role: Role.admin },
  });
  await prisma.user.upsert({
    where: { email: 'user@example.com' },
    update: {},
    create: { email: 'user@example.com', passwordHash, role: Role.user },
  });

  const first = ['Ava', 'Liam', 'Noah', 'Emma', 'Olivia', 'Mia', 'Lucas', 'Ethan', 'Sofia', 'Aria'];
  const last = ['Smith', 'Johnson', 'Brown', 'Garcia', 'Miller', 'Davis', 'Lopez', 'Wilson', 'Lee', 'Clark'];
  await prisma.patient.deleteMany();
  for (let i = 0; i < 25; i++) {
    const f = first[i % first.length];
    const l = last[(i * 3) % last.length];
    await prisma.patient.create({
      data: {
        firstName: f,
        lastName: l,
        email: `${f}.${l}.${i}@example.com`.toLowerCase(),
        phoneNumber: `+1-555-01${String(i).padStart(2, '0')}`,
        dob: new Date(1960 + (i % 50), i % 12, ((i * 7) % 27) + 1),
      },
    });
  }
  console.log('Seed complete');
}

main().finally(() => prisma.$disconnect());
