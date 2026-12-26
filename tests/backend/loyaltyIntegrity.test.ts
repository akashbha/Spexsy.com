import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryLoyaltyRepository } from '../../server/repositories/memory/MemoryLoyaltyRepository.js';
import { ValidationError } from '../../server/errors/AppError.js';

describe('Loyalty Integrity, Adjustments & Config', () => {
  let loyalty: MemoryLoyaltyRepository;

  beforeEach(() => {
    loyalty = new MemoryLoyaltyRepository();
  });

  it('persists audited staff credit and debit coin adjustments into wallet and ledger', async () => {
    const customerId = 'cust-loyalty-1';
    const staffId = 'staff-kengeri-1';

    const credit = await loyalty.adjustCoins(
      customerId,
      25,
      'Goodwill studio credit',
      'kengeri',
      staffId
    );
    expect(credit.wallet.balance).toBe(25);
    expect(credit.wallet.totalEarned).toBe(25);
    expect(credit.transaction.delta).toBe(25);
    expect(credit.transaction.type).toBe('ADMIN_ADJUSTMENT');
    expect(credit.transaction.note).toBe('Goodwill studio credit');

    const debit = await loyalty.adjustCoins(
      customerId,
      -10,
      'Correction for duplicate credit',
      'kengeri',
      staffId
    );
    expect(debit.wallet.balance).toBe(15);
    expect(debit.wallet.totalRedeemed).toBe(10);
    expect(debit.transaction.delta).toBe(-10);
    expect(debit.transaction.type).toBe('ADMIN_ADJUSTMENT');
    expect(debit.wallet.transactions).toHaveLength(2);
  });

  it('rejects zero delta, missing reason, or insufficient balance on coin adjustment', async () => {
    const customerId = 'cust-loyalty-2';
    const staffId = 'staff-kengeri-1';

    await expect(
      loyalty.adjustCoins(customerId, 0, 'Zero', 'kengeri', staffId)
    ).rejects.toThrow(ValidationError);

    await expect(
      loyalty.adjustCoins(customerId, 10, '   ', 'kengeri', staffId)
    ).rejects.toThrow(ValidationError);

    await expect(
      loyalty.adjustCoins(customerId, -5, 'Over-debit', 'kengeri', staffId)
    ).rejects.toThrow(ValidationError);
  });

  it('protects held_coins from debit adjustments and deduplicates idempotent requests', async () => {
    const customerId = 'cust-loyalty-3';
    const staffId = 'staff-kengeri-1';

    await loyalty.adjustCoins(customerId, 20, 'Initial credit', 'kengeri', staffId, 'IDEM-INIT-1');
    // Duplicate idempotent request should not credit twice
    const dup = await loyalty.adjustCoins(customerId, 20, 'Initial credit', 'kengeri', staffId, 'IDEM-INIT-1');
    expect(dup.wallet.balance).toBe(20);
    expect(dup.wallet.transactions).toHaveLength(1);

    // Hold 15 coins via redemption request
    await loyalty.createRedemption(customerId, 15, 'kengeri');
    // Debit of -10 would leave 10 < 15 held_coins -> must reject
    await expect(
      loyalty.adjustCoins(customerId, -10, 'Exceeds available', 'kengeri', staffId)
    ).rejects.toThrow(ValidationError);

    // Debit of -5 leaves 15 == held_coins -> allowed
    const ok = await loyalty.adjustCoins(customerId, -5, 'Within available', 'kengeri', staffId);
    expect(ok.wallet.balance).toBe(15);

    // Concurrent duplicate adjustment with same idempotencyKey must only apply once
    const [c1, c2] = await Promise.all([
      loyalty.adjustCoins(customerId, 10, 'Concurrent bonus', 'kengeri', staffId, 'IDEM-CONC-1'),
      loyalty.adjustCoins(customerId, 10, 'Concurrent bonus', 'kengeri', staffId, 'IDEM-CONC-1'),
    ]);
    expect(c1.wallet.balance).toBe(25);
    expect(c2.wallet.balance).toBe(25);

    // Reusing same idempotencyKey with different details must be rejected
    await expect(
      loyalty.adjustCoins(customerId, 20, 'Different amount', 'kengeri', staffId, 'IDEM-CONC-1')
    ).rejects.toThrow(ValidationError);
  });

  it('persists reward configuration updates', async () => {
    const initial = await loyalty.getRewardConfig();
    expect(initial.dailyCheckinCoins).toBe(1);

    const updated = await loyalty.updateRewardConfig({
      dailyCheckinCoins: 2,
      maxCoinsPerVisit: 600,
    });
    expect(updated.dailyCheckinCoins).toBe(2);
    expect(updated.maxCoinsPerVisit).toBe(600);

    const fetched = await loyalty.getRewardConfig();
    expect(fetched.dailyCheckinCoins).toBe(2);
    expect(fetched.maxCoinsPerVisit).toBe(600);
  });
});
