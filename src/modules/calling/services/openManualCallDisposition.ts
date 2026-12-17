export interface ManualDispositionLead {
  id: string | number;
  studentName?: string | null;
  studentMobile?: string | null;
}

/**
 * Android no-op implementation so shared lead UI components bundle zero iOS calling modules.
 */
export function openManualCallDisposition(
  _lead: ManualDispositionLead | null | undefined,
): boolean {
  return false;
}
