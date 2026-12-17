/* =========================================================
   CALL RECORDING UTILITIES & HELPERS
========================================================= */

export type CallType = 'incoming' | 'outgoing' | 'unknown';

export const IOS_SUPPORTED_AUDIO_EXTENSIONS = new Set([
  '.m4a',
  '.mp3',
  '.aac',
  '.wav',
  '.caf',
]);

export const IOS_UNSUPPORTED_AUDIO_EXTENSIONS = new Set([
  '.amr',
  '.awb',
  '.3gp',
  '.3gpp',
  '.opus',
  '.ogg',
  '.oga',
  '.webm',
]);

const MIME_TO_AUDIO_EXTENSION: Record<string, string> = {
  'audio/mp4': '.m4a',
  'audio/m4a': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/aacp': '.m4a',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/mpeg3': '.mp3',
  'audio/x-mpeg-3': '.mp3',
  'audio/aac': '.aac',
  'audio/x-aac': '.aac',
  'audio/adts': '.aac',
  'audio/wav': '.wav',
  'audio/wave': '.wav',
  'audio/x-wav': '.wav',
  'audio/vnd.wave': '.wav',
  'audio/caf': '.caf',
  'audio/x-caf': '.caf',
  'audio/amr': '.amr',
  'audio/amr-nb': '.amr',
  'audio/amr-wb': '.awb',
  'audio/3gpp': '.3gp',
  'video/3gpp': '.3gp',
  'audio/3gp': '.3gp',
  'audio/3gpp2': '.3gp',
  'video/3gpp2': '.3gp',
  'audio/opus': '.opus',
  'audio/ogg': '.ogg',
  'application/ogg': '.ogg',
  'audio/vorbis': '.ogg',
  'audio/webm': '.webm',
  'video/webm': '.webm',
};

export const safeDecodeUriComponent = (value?: string | null): string => {
  if (value === null || value === undefined) return '';
  const str = String(value);
  try {
    return decodeURIComponent(str);
  } catch {
    return str;
  }
};

export const extractAudioExtension = (fileName?: string | null): string | null => {
  if (!fileName || typeof fileName !== 'string') return null;
  const cleaned = safeDecodeUriComponent(fileName)
    .trim()
    .split('?')[0]
    .split('#')[0];
  const match = cleaned.match(/(\.(?:3gpp?|[a-z][a-z0-9]{1,4}))$/i);
  return match ? match[1].toLowerCase() : null;
};

export const getExtensionFromMimeType = (contentType?: string | null): string | null => {
  if (!contentType || typeof contentType !== 'string') return null;
  const lowerFull = contentType.trim().toLowerCase();
  if (!lowerFull || lowerFull === 'null') return null;

  const baseMime = lowerFull.split(';')[0].trim();
  if (!baseMime || baseMime === 'application/octet-stream' || baseMime === 'binary/octet-stream') {
    return null;
  }

  if ((baseMime === 'audio/ogg' || baseMime === 'application/ogg') && lowerFull.includes('opus')) {
    return '.opus';
  }

  return MIME_TO_AUDIO_EXTENSION[baseMime] ?? null;
};

const bytesToAscii = (bytes: Uint8Array, start: number, length: number): string => {
  let out = '';
  const end = Math.min(bytes.length, start + length);
  for (let i = start; i < end; i += 1) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
};

/**
 * Inspects container / frame header magic bytes to identify the audio format.
 */
export const detectAudioExtensionFromHeader = (bytes: Uint8Array): string | null => {
  if (!bytes || bytes.length < 2) return null;

  // #!AMR / #!AMR-WB
  if (bytes.length >= 5 && bytesToAscii(bytes, 0, 5) === '#!AMR') {
    return '.amr';
  }

  // RIFF....WAVE
  if (
    bytes.length >= 12 &&
    bytesToAscii(bytes, 0, 4) === 'RIFF' &&
    bytesToAscii(bytes, 8, 4) === 'WAVE'
  ) {
    return '.wav';
  }

  // Core Audio Format (caff)
  if (bytes.length >= 4 && bytesToAscii(bytes, 0, 4) === 'caff') {
    return '.caf';
  }

  // Ogg / Opus container (OggS)
  if (bytes.length >= 4 && bytesToAscii(bytes, 0, 4) === 'OggS') {
    const headerAscii = bytesToAscii(bytes, 0, Math.min(bytes.length, 64));
    return headerAscii.includes('OpusHead') ? '.opus' : '.ogg';
  }

  // WebM / Matroska EBML header (0x1A 0x45 0xDF 0xA3)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return '.webm';
  }

  // ISO BMFF box (ftypM4A / ftypmp42 / ftypisom / ftyp3gp)
  if (bytes.length >= 12 && bytesToAscii(bytes, 4, 4) === 'ftyp') {
    const majorBrand = bytesToAscii(bytes, 8, 4).toLowerCase();
    if (majorBrand.startsWith('3gp') || majorBrand.startsWith('3g2')) {
      return '.3gp';
    }
    if (
      majorBrand.startsWith('m4a') ||
      majorBrand.startsWith('m4b') ||
      majorBrand === 'mp42' ||
      majorBrand === 'isom' ||
      majorBrand === 'iso2' ||
      majorBrand === 'mp41'
    ) {
      return '.m4a';
    }

    // Check compatible brands if major brand is uncommon
    for (let offset = 16; offset + 4 <= bytes.length; offset += 4) {
      const compat = bytesToAscii(bytes, offset, 4).toLowerCase();
      if (compat.startsWith('3gp') || compat.startsWith('3g2')) {
        return '.3gp';
      }
      if (compat.startsWith('m4a') || compat === 'mp42' || compat === 'isom') {
        return '.m4a';
      }
    }
  }

  // ID3v2-tagged MP3
  if (bytes.length >= 3 && bytesToAscii(bytes, 0, 3) === 'ID3') {
    return '.mp3';
  }

  // ADTS AAC frame sync: 12-bit syncword 0xFFF + layer == 00 -> (bytes[1] & 0xF6) === 0xF0
  if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) {
    return '.aac';
  }

  // MPEG Audio frame sync (MP3): 11-bit syncword 0xFFE + valid version (!= 01) + non-zero layer
  if (
    bytes[0] === 0xff &&
    (bytes[1] & 0xe0) === 0xe0 &&
    (bytes[1] & 0x06) !== 0x00 &&
    (bytes[1] & 0x18) !== 0x08
  ) {
    return '.mp3';
  }

  return null;
};

export interface AudioFormatInput {
  fileName?: string | null;
  contentType?: string | null;
  detectedExt?: string | null;
}

export const resolveAudioExtension = ({
  fileName,
  contentType,
  detectedExt,
}: AudioFormatInput): string | null => {
  if (detectedExt && typeof detectedExt === 'string') {
    const normalized = detectedExt.trim().toLowerCase();
    if (normalized) {
      return normalized.startsWith('.') ? normalized : `.${normalized}`;
    }
  }

  const mimeExt = getExtensionFromMimeType(contentType);
  if (mimeExt) {
    return mimeExt;
  }

  return extractAudioExtension(fileName);
};

export const getIosUnsupportedAudioMessage = (formatLabel?: string | null): string => {
  const cleanLabel = formatLabel ? formatLabel.replace(/^\./, '').trim().toUpperCase() : '';
  const formatPart = cleanLabel ? ` (${cleanLabel})` : '';
  return (
    `This call recording${formatPart} cannot be played on iPhone. ` +
    'AMR, 3GP, and Opus/OGG/WebM recordings must be converted to M4A, MP3, AAC, or WAV on the server for iOS playback.'
  );
};

/**
 * Returns false only when the resolved format is known to be unsupported on iOS AVPlayer.
 * Returns true for supported formats (.m4a, .mp3, .aac, .wav, .caf) and for unknown formats
 * prior to magic-byte inspection so extensionless files can still be downloaded and inspected.
 */
export const isIosSupportedAudioFormat = (input: AudioFormatInput): boolean => {
  const resolved = resolveAudioExtension(input);
  if (!resolved) {
    return true;
  }
  if (IOS_SUPPORTED_AUDIO_EXTENSIONS.has(resolved)) {
    return true;
  }
  if (IOS_UNSUPPORTED_AUDIO_EXTENSIONS.has(resolved)) {
    return false;
  }
  return false;
};

export const resolveRecordingContentType = (recording: any): string | null => {
  if (!recording || typeof recording !== 'object') return null;
  const direct =
    recording.contentType ??
    recording.ContentType ??
    recording.recordingContentType ??
    recording.RecordingContentType ??
    recording.mimeType ??
    recording.MimeType;

  if (typeof direct === 'string' && direct.trim() && direct.trim().toLowerCase() !== 'null') {
    return direct.trim();
  }

  const metadataRaw = recording.metadata ?? recording.Metadata;
  if (metadataRaw) {
    try {
      const parsed = typeof metadataRaw === 'string' ? JSON.parse(metadataRaw) : metadataRaw;
      const metaType = parsed?.contentType ?? parsed?.mimeType ?? parsed?.audioFormat;
      if (typeof metaType === 'string' && metaType.trim() && metaType.trim().toLowerCase() !== 'null') {
        return metaType.trim();
      }
    } catch {
      // ignore JSON parse error
    }
  }

  return null;
};

export interface CallStatusInfo {
  label: string;
  badgeText: string;
  color: string;
  bg: string;
}

export interface DirectionInfo {
  label: string;
  badgeText: string;
  color: string;
  bg: string;
  iconName: string;
}

export const getCallTypeFromMetadata = (
  metadata?: string | null,
): CallType => {
  if (!metadata) return 'unknown';

  try {
    const parsed = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
    const type = parsed?.callType;

    if (type === 'incoming' || type === 'outgoing') {
      return type;
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
};

export const resolveCallType = (recording: any): CallType => {
  const direct = recording?.callType ?? recording?.CallType;
  if (typeof direct === 'string') {
    const lower = direct.toLowerCase();
    if (lower === 'incoming' || lower === 'outgoing') {
      return lower;
    }
  }
  const metadata = recording?.metadata ?? recording?.Metadata;
  return getCallTypeFromMetadata(metadata);
};

export const resolveRecordingFileName = (
  recording: any,
  index?: number,
): string => {
  if (!recording) {
    return index !== undefined ? `Call Recording ${index + 1}` : 'Call Recording';
  }

  const clean = (val?: string | null): string => {
    if (!val || typeof val !== 'string') return '';
    let res = val.trim();
    // Strip URL or directory path prefix if present
    res = res.split('/').pop()?.split('\\').pop()?.split('?')[0] ?? res;
    res = safeDecodeUriComponent(res);
    return res.trim();
  };

  // 1. Direct name properties
  const direct =
    recording.fileName ??
    recording.FileName ??
    recording.recordingName ??
    recording.RecordingName ??
    recording.originalFileName ??
    recording.OriginalFileName ??
    recording.storedFileName ??
    recording.StoredFileName ??
    recording.rawFileName ??
    recording.name ??
    recording.Name;

  const directClean = clean(direct);
  if (directClean) {
    return directClean;
  }

  // 2. Metadata JSON property
  const metadata = recording.metadata ?? recording.Metadata;
  if (metadata) {
    try {
      const parsed =
        typeof metadata === 'string'
          ? JSON.parse(metadata)
          : metadata;
      const metaName =
        parsed?.fileName ??
        parsed?.recordingName ??
        parsed?.originalFileName ??
        parsed?.name;
      const metaClean = clean(metaName);
      if (metaClean) {
        return metaClean;
      }
    } catch {
      // ignore JSON parse error
    }
  }

  // 3. Path or URL properties (filePath, recordingPath, recordingUrl, fileUrl, url)
  const pathOrUrl =
    recording.filePath ??
    recording.FilePath ??
    recording.recordingPath ??
    recording.RecordingPath ??
    recording.recordingUrl ??
    recording.RecordingUrl ??
    recording.fileUrl ??
    recording.FileUrl ??
    recording.url ??
    recording.Url;

  const pathClean = clean(pathOrUrl);
  if (pathClean) {
    return pathClean;
  }

  // 4. Fallback: Call ID or index
  const callId =
    recording.callId ??
    recording.CallId ??
    recording.referenceId ??
    recording.ReferenceId ??
    recording.id ??
    recording.Id;
  if (callId) {
    const cleanId = String(callId).replace(/^call-/, '');
    return `Call-${cleanId}`;
  }

  return index !== undefined
    ? `Call Recording ${index + 1}`
    : 'Call Recording';
};

export const hasRecordingFile = (recording: any): boolean => {
  if (!recording) return false;

  // Check downloadUrl specifically if present
  const downloadUrl = recording?.downloadUrl ?? recording?.DownloadUrl;
  const isDownloadUrlNull =
    downloadUrl === null ||
    (typeof downloadUrl === 'string' &&
      (downloadUrl.trim().length === 0 || downloadUrl.trim().toLowerCase() === 'null'));

  // If downloadUrl was explicitly provided on the recording and is null/empty -> no recording file
  if (('downloadUrl' in recording || 'DownloadUrl' in recording) && isDownloadUrlNull) {
    return false;
  }

  const rawRecordingFile =
    recording?.fileName ??
    recording?.FileName ??
    recording?.recording ??
    recording?.Recording ??
    recording?.recordingName ??
    recording?.RecordingName ??
    recording?.originalFileName ??
    recording?.OriginalFileName ??
    downloadUrl;

  const hasFile = Boolean(
    rawRecordingFile &&
    (typeof rawRecordingFile === 'object' ||
      (typeof rawRecordingFile === 'string' &&
        rawRecordingFile.trim().length > 0 &&
        rawRecordingFile.trim().toLowerCase() !== 'null'))
  );

  const rawContentType =
    recording?.contentType ??
    recording?.ContentType ??
    recording?.recordingContentType ??
    recording?.RecordingContentType;

  const isContentTypeNull =
    rawContentType === null ||
    (typeof rawContentType === 'string' && rawContentType.trim().toLowerCase() === 'null');

  return hasFile && !isContentTypeNull;
};

export const formatRecordingTime = (seconds: number = 0): string => {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`;
};

export const formatRecordingDuration = (seconds: number = 0): string => {
  const safeSeconds = Math.max(0, Math.floor(seconds || 0));
  if (safeSeconds < 60) {
    return `${safeSeconds} sec`;
  }

  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;

  if (minutes < 60) {
    return `${minutes} min ${remainingSeconds} sec`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return `${hours} hr ${remainingMinutes} min`;
};

export const formatTimeOnly = (isoString?: string): string => {
  if (!isoString) return '';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return String(isoString);
    return d.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return String(isoString);
  }
};

export const formatCallDateTime = (dateString?: string): string => {
  if (!dateString) return '-';
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return String(dateString);
    const ist = new Date(d.getTime() + 330 * 60_000);
    return ist.toLocaleString(undefined, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'UTC',
    });
  } catch {
    return String(dateString);
  }
};

export const getCallStatusInfo = (status?: string | null): CallStatusInfo | null => {
  if (!status) return null;
  const s = status.trim().toLowerCase();
  switch (s) {
    case 'missed':
      return {
        label: 'Missed',
        badgeText: 'MISSED',
        color: '#DC2626',
        bg: '#FEE2E2',
      };
    case 'unanswered':
      return {
        label: 'Unanswered',
        badgeText: 'UNANSWERED',
        color: '#D97706',
        bg: '#FEF3C7',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        badgeText: 'REJECTED',
        color: '#DC2626',
        bg: '#FEE2E2',
      };
    case 'cancelled':
    case 'canceled':
      return {
        label: 'Cancelled',
        badgeText: 'CANCELLED',
        color: '#6B7280',
        bg: '#F3F4F6',
      };
    case 'completed':
    case 'answered':
    case 'success':
    default:
      // Never display COMPLETED status badge
      return null;
  }
};

export const getDirectionInfo = (callType: CallType): DirectionInfo => {
  if (callType === 'incoming') {
    return {
      label: 'Incoming',
      badgeText: 'INCOMING',
      color: '#18A66A',
      bg: '#E9F8F1',
      iconName: 'call-received',
    };
  }
  if (callType === 'outgoing') {
    return {
      label: 'Outgoing',
      badgeText: 'OUTGOING',
      color: '#596AF0',
      bg: '#EEF0FF',
      iconName: 'call-made',
    };
  }
  return {
    label: 'Call',
    badgeText: 'CALL',
    color: '#697080',
    bg: '#F2F3F7',
    iconName: 'call',
  };
};

export interface ParsedCallDetails {
  callId: any;
  leadId: any;
  callType: CallType;
  callStatus: string;
  duration: number;
  phoneNumber?: string;
  activityDate?: string;
  callStartedAt?: string;
  callEndedAt?: string;
  hasRecording: boolean;
  rawFileName: string;
  displayTitle: string;
  description: string;
  userName: string | null;
  userId: number | string | null;
  isMissedUnansweredOrRejected: boolean;
}

export const parseCallDetails = (record: any): ParsedCallDetails => {
  const metadataRaw = record?.metadata ?? record?.Metadata;
  let metadataObj: any = {};
  if (typeof metadataRaw === 'string') {
    try {
      metadataObj = JSON.parse(metadataRaw);
    } catch {
      metadataObj = {};
    }
  } else if (metadataRaw && typeof metadataRaw === 'object') {
    metadataObj = metadataRaw;
  }

  const callId = record?.callId ?? record?.CallId ?? record?.id ?? record?.Id;
  const leadId = record?.leadId ?? record?.LeadId;

  // 1. Call Type
  const metaType = metadataObj?.callType;
  const callType: CallType = (metaType === 'incoming' || metaType === 'outgoing')
    ? metaType
    : resolveCallType(record);
  const isIncoming = callType === 'incoming';
  const isOutgoing = callType === 'outgoing';

  // 2. Call Status
  const rawCallStatus =
    metadataObj?.callStatus ??
    metadataObj?.CallStatus ??
    metadataObj?.call_status ??
    record?.callStatus ??
    record?.CallStatus;

  const normalizedCallStatus =
    typeof rawCallStatus === 'string'
      ? rawCallStatus.trim().toLowerCase()
      : '';

  // 3. Duration
  const duration = Number(
    metadataObj?.duration ??
    record?.duration ??
    record?.Duration ??
    record?.durationSeconds ??
    0
  );

  let callStatus = normalizedCallStatus;
  if (!callStatus) {
    callStatus = 'completed';
  }

  const isMissedUnansweredOrRejected =
    callStatus === 'unanswered' ||
    callStatus === 'missed' ||
    callStatus === 'rejected' ||
    callStatus === 'cancelled' ||
    callStatus === 'canceled' ||
    callStatus.includes('miss') ||
    callStatus.includes('unanswered') ||
    callStatus.includes('reject') ||
    callStatus.includes('cancel');

  const phoneNumber =
    metadataObj?.number ??
    metadataObj?.phoneNumber ??
    record?.phoneNumber ??
    record?.number;

  const activityDate =
    metadataObj?.callDateTime ??
    metadataObj?.callStartedAt ??
    record?.callDateTime ??
    record?.CallDateTime ??
    record?.callStartedAt ??
    record?.CallStartedAt ??
    record?.createdAt ??
    record?.CreatedAt;

  const callStartedAt = metadataObj?.callStartedAt ?? record?.callStartedAt ?? record?.CallStartedAt;
  const callEndedAt = metadataObj?.callEndedAt ?? record?.callEndedAt ?? record?.CallEndedAt;

  const hasRecording = hasRecordingFile(record);
  const rawFileName = resolveRecordingFileName(record);

  const displayTitle = isMissedUnansweredOrRejected
    ? (isIncoming ? 'Incoming Call' : isOutgoing ? 'Outgoing Call' : 'Call')
    : (!hasRecording
        ? (phoneNumber || (callId ? `Call #${callId}` : (isIncoming ? 'Incoming Call' : isOutgoing ? 'Outgoing Call' : 'Call Log')))
        : (rawFileName || (isIncoming ? 'Incoming Call' : isOutgoing ? 'Outgoing Call' : 'Call Recording')));

  const durationText = duration > 0 ? `Duration: ${duration}s` : null;
  const details = [
    phoneNumber ? `Contact: ${phoneNumber}` : null,
    durationText,
    !hasRecording ? 'Recording unavailable' : null,
  ].filter(Boolean).join(' • ');

  const counsellorId = record?.counsellorLoginId ?? record?.CounsellorLoginId;
  const userName = record?.userName ?? record?.counsellorName ?? (counsellorId != null ? `User ${counsellorId}` : null);

  return {
    callId,
    leadId,
    callType,
    callStatus,
    duration,
    phoneNumber,
    activityDate: activityDate ? String(activityDate) : undefined,
    callStartedAt,
    callEndedAt,
    hasRecording,
    rawFileName,
    displayTitle,
    description: details || 'Call activity',
    userName,
    userId: counsellorId ?? null,
    isMissedUnansweredOrRejected,
  };
};
