import { describe, expect, it } from 'vitest';
import { assertAllStoreAccess, checkoutStores, orderStoreFilter } from '../../server/authorization/storeAccess.js';
import type { PublicStaffProfile } from '../../shared/contracts/staffAuth.js';

const staff = { isActive: true, roleId: 'store_manager', assignedStoreIds: ['spexsy-kengeri'] } as PublicStaffProfile;

describe('order and delivery store scope', () => {
  it('limits single-store reads to a unique authorized branch', () => {
    expect(orderStoreFilter({ ...staff, assignedStoreIds: ['kengeri','spexsy-kengeri'] }, null)).toBe('kengeri');
    expect(orderStoreFilter(staff, 'kengeri')).toBe('kengeri');
    expect(orderStoreFilter(staff, 'spexsy-kengeri')).toBe('kengeri');
  });
  it('rejects unauthorized, malformed, inactive and unassigned access', () => {
    for (const id of ['mallathalli', 'spexsy-mallathalli', '', 'other']) {
      expect(() => orderStoreFilter({ ...staff, allStoresAccess: true }, id)).toThrow();
    }
    expect(() => orderStoreFilter({ ...staff, assignedStoreIds: [] }, null)).toThrow();
    expect(() => assertAllStoreAccess(staff)).toThrow();
    expect(checkoutStores({ ...staff, isActive: false })).toEqual([]);
  });
  it('allows both branches for an active all-store administrator', () => {
    const admin = { ...staff, roleId: 'admin' as const, allStoresAccess: true };
    expect(() => assertAllStoreAccess(admin)).not.toThrow();
    expect(orderStoreFilter(admin, null)).toBeUndefined();
    expect(orderStoreFilter(admin, 'mallathalli')).toBe('mallathalli');
  });
});
