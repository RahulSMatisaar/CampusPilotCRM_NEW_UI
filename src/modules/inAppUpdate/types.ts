export enum UpdateAvailability {
  UNKNOWN = 0,
  NOT_AVAILABLE = 1,
  AVAILABLE = 2,
  DEVELOPER_TRIGGERED_UPDATE_IN_PROGRESS = 3,
}

export enum AppUpdateType {
  FLEXIBLE = 0,
  IMMEDIATE = 1,
}

export enum InstallStatus {
  UNKNOWN = 0,
  PENDING = 1,
  DOWNLOADING = 2,
  DOWNLOADED = 11,
  INSTALLING = 4,
  INSTALLED = 5,
  FAILED = 6,
  CANCELED = 7,
}

export interface InAppUpdateInfo {
  updateAvailability: UpdateAvailability;
  availableVersionCode: number;
  updatePriority: number; // 0 to 5
  clientVersionStalenessDays: number;
  isImmediateAllowed: boolean;
  isFlexibleAllowed: boolean;
  installStatus: InstallStatus;
  error?: string;
}

export interface InstallStatusEvent {
  installStatus: InstallStatus;
  bytesDownloaded: number;
  totalBytesToDownload: number;
  installErrorCode: number;
}

export type SmartUpdatePolicy =
  | 'none'
  | 'optional' // Priority 0–1: Prompt with "Update Now" and "Later"
  | 'flexible' // Priority 2–3: Background download with progress & "Install Now"
  | 'mandatory'; // Priority 4–5: Fullscreen immediate blocking update

export interface CheckUpdateResult {
  isAvailable: boolean;
  policy: SmartUpdatePolicy;
  info: InAppUpdateInfo | null;
  error?: string;
}
