/* =========================================================
   CALL RECORDING UTILITIES & HELPERS
========================================================= */

export type CallType = 'incoming' | 'outgoing' | 'unknown';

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
    try {
      res = decodeURIComponent(res);
    } catch {
      // ignore
    }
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
    recording.id ??
    recording.Id;
  if (callId) {
    return `Call-${callId}`;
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
