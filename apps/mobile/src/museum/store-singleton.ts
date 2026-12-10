import { openMobileStore, type MobileStoreHandle } from '../storage/museum-store';

let pending: Promise<MobileStoreHandle> | null = null;

/**
 * One connection for the lifetime of the app. Opening SQLCipher twice would
 * race on the same file, and React can mount effects more than once.
 */
export function getMobileStore(): Promise<MobileStoreHandle> {
  pending ??= openMobileStore();
  return pending;
}
