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

  it('persists reward configuration updates', async () => {
    const initial = await loyalty.getRewardConfig();
    expect(initial.dailyCheckinCoins).toBe(1);

    const updated = await loyalty.updateRewardConfig({
      dailyCheckinCoins: 2,
      maxCoinsPerRedemption: 600,
    });
    expect(updated.dailyCheckinCoins).toBe(2);
    expect(updated.maxCoinsPerRedemption).toBe(600);

    const fetched = await loyalty.getRewardConfig();
    expect(fetched.dailyCheckinCoins).toBe(2);
    expect(fetched.maxCoinsPerRedemption).toBe(600);
  });
});
