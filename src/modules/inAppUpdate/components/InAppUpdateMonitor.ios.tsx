import type React from 'react';

/**
 * iOS distributes updates through the App Store rather than Google Play In-App Updates,
 * so the Play Core update monitor is intentionally a no-op on iOS.
 */
export const InAppUpdateMonitor: React.FC = () => null;
