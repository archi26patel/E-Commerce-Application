import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
try {
  const result = await prisma.$queryRaw`SELECT 1 AS ok`;
  const count = await prisma.systemSetting.count();
  console.log('PRISMA_DB_OK:', result, 'system_settings count:', count);
} finally {
  await prisma.$disconnect();
}
