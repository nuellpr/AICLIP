import { afterEach, describe, expect, it } from 'vitest';
import { prisma } from '@clipforge/database';
import { settleAndCredit } from '../src/paymentRoutes';

const log = { info: () => {}, warn: () => {} } as any;
const fakeServer = { log } as any;

describe('settleAndCredit promo guard', () => {
  let userId = '';

  afterEach(async () => {
    if (!userId) return;
    await prisma.subscription.deleteMany({ where: { userId } });
    await prisma.transaction.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    userId = '';
  });

  it('rejects a second subscription for the same user', async () => {
    const user = await prisma.user.create({
      data: { email: `sub-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com` },
    });
    userId = user.id;
    await prisma.subscription.create({
      data: { userId, plan: 'FREE', status: 'ACTIVE', credits: 2 },
    });

    await expect(
      prisma.subscription.create({ data: { userId, plan: 'PRO', status: 'ACTIVE', credits: 100 } })
    ).rejects.toThrow();
  });

  it('credits only once when two orders use the same promo', async () => {
    const user = await prisma.user.create({
      data: { email: `promo-${Date.now()}-${Math.floor(Math.random() * 10000)}@example.com` },
    });
    userId = user.id;

    const stamp = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const orderA = `TRX-A-${stamp}`;
    const orderB = `TRX-B-${stamp}`;
    const base = {
      userId,
      plan: 'STANDAR',
      amount: 1000,
      creditsAdded: 30,
      status: 'PENDING',
      promoCode: 'FORGE1',
    };
    await prisma.transaction.create({ data: { ...base, orderId: orderA } });
    await prisma.transaction.create({ data: { ...base, orderId: orderB } });

    const first = await settleAndCredit(orderA, 'mayar', fakeServer);
    const second = await settleAndCredit(orderB, 'mayar', fakeServer);

    expect(first.ok).toBe(true);
    expect(first.ok && first.already).toBe(false);
    expect(second.ok).toBe(true);
    expect(second.ok && second.already).toBe(true);

    const sub = await prisma.subscription.findUnique({ where: { userId } });
    expect(sub?.credits).toBe(30);
  });
});
