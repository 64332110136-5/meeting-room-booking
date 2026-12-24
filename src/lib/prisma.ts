import { PrismaClient } from '@prisma/client';

// ป้องกัน Error: Do not know how to serialize a BigInt ตอนส่งผ่าน NextResponse.json()
if (typeof BigInt !== 'undefined' && !('toJSON' in BigInt.prototype)) {
  Object.defineProperty(BigInt.prototype, 'toJSON', {
    value: function (this: bigint) {
      return this.toString();
    },
    writable: true,
    configurable: true,
  });
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma = globalForPrisma.prisma || new PrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export async function queryWithRetry<T>(
  operation: () => Promise<T>,
  retries = 2
): Promise<T> {
  try {
    return await operation();
  } catch (error: unknown) {
    const code = (error as { code?: string })?.code;
    if (retries > 0 && (code === 'P1017' || code === 'P1001' || code === 'P2024')) {
      await new Promise((resolve) => setTimeout(resolve, 350));
      return queryWithRetry(operation, retries - 1);
    }
    throw error;
  }
}