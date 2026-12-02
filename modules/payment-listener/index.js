import { requireOptionalNativeModule } from 'expo-modules-core';

/*
 * Bridge to the native notification listener (android/.../PaymentListenerService.kt).
 * Android only delivers other apps' notifications after the user grants "Notification access"
 * for Keep Tabs in system settings. Missing on web / Expo Go, where these calls do nothing.
 */
const PaymentListener = requireOptionalNativeModule('PaymentListener');

export const listenerAvailable = !!PaymentListener;

/** True when Keep Tabs has notification access. */
export function hasAccess() {
  return PaymentListener?.hasAccess() ?? false;
}

/** Opens the system "Notification access" screen. */
export function openAccessSettings() {
  PaymentListener?.openAccessSettings();
}
