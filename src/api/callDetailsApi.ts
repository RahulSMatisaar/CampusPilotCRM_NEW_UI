import {
  store,
} from '../store';

import baseApi from './baseApi';
import { API_ENDPOINTS } from '../../config/endpoints';
import { refreshAuthSession } from './setupAuthInterceptors';
import {
  Directory,
  File,
  FileHandle,
  FileMode,
  Paths,
} from 'expo-file-system';
import {
  detectAudioExtensionFromHeader,
  extractAudioExtension,
  resolveAudioExtension,
  safeDecodeUriComponent,
} from '../modules/leads/utils/callRecordingUtils';
export interface CreateCallDetailsParams {
  callId: number;
  leadId: string;
  callType: 'incoming' | 'outgoing';
  callStatus: string;
  callStartedAt: string;
  callEndedAt?: string;
  callDateTime?: string;
  durationSeconds?: number;
  provider?: string;
  failureReason?: string;
  metadata?: string;
  fileName?: string;
  recording?: {
    uri: string;
    name: string;
    type: string;
  };
}

export const createCallDetails =
  async (
    params: CreateCallDetailsParams,
  ) => {
         const formData =
      new FormData();

    formData.append(
      'CallId',
      String(params.callId),
    );

    formData.append(
      'LeadId',
      params.leadId,
    );

    formData.append(
      'CallType',
      params.callType,
    );

    formData.append(
      'CallStatus',
      params.callStatus,
    );

    const callDateTimeVal = params.callDateTime || params.callStartedAt;
    if (callDateTimeVal) {
      formData.append(
        'CallDateTime',
        callDateTimeVal,
      );
      formData.append(
        'callDateTime',
        callDateTimeVal,
      );
      formData.append(
        'CallTime',
        callDateTimeVal,
      );
      formData.append(
        'callTime',
        callDateTimeVal,
      );
    }

    formData.append(
      'callStartedAt',
      params.callStartedAt,
    );
    formData.append(
      'CallStartedAt',
      params.callStartedAt,
    );

    if (params.callEndedAt) {
      formData.append(
        'callEndedAt',
        params.callEndedAt,
      );
      formData.append(
        'CallEndedAt',
        params.callEndedAt,
      );
    }

    if (
      params.durationSeconds !==
      undefined
    ) {
      formData.append(
        'durationSeconds',
        String(
          params.durationSeconds,
        ),
      );
    }

    if (params.provider) {
      formData.append(
        'Provider',
        params.provider,
      );
    }

    if (params.failureReason) {
      formData.append(
        'FailureReason',
        params.failureReason,
      );
    }

    if (params.metadata) {
      formData.append(
        'Metadata',
        params.metadata,
      );
    }

    if (params.fileName) {
      formData.append(
        'FileName',
        params.fileName,
      );
      formData.append(
        'RecordingName',
        params.fileName,
      );
      formData.append(
        'OriginalFileName',
        params.fileName,
      );
    }

    if (params.recording) {
      const fileUri =
        params.recording.uri.startsWith('file://') ||
        params.recording.uri.startsWith('content://')
          ? params.recording.uri
          : `file://${params.recording.uri}`;

      const fileObj = {
        uri: fileUri,
        name: params.recording.name,
        type: params.recording.type,
      };

      formData.append('Recording', fileObj as any);
      formData.append('File', fileObj as any);
    }

    const token = store.getState().auth.accessToken;
    const hasRecordingFile = Boolean(params.recording);

    return baseApi.post(
      '/CallDetails/Create',
      formData,
      {
        timeout: hasRecordingFile ? 90000 : 30000,
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );
  };
 export const getRecordingsByLeadId = async (leadId: string) => {
  return baseApi.get('/CallDetails/GetRecordingsByLeadId', {
    params: { leadId },
  });
};
export interface DownloadRecordingOptions {
  signal?: AbortSignal;
  contentTypeHint?: string | null;
}

export interface DownloadedRecordingResult {
  uri: string;
  fileName: string;
  extension: string | null;
  detectedExt: string | null;
  contentType: string | null;
  size: number;
}

const createAbortError = (): Error => {
  const err = new Error('The download was aborted.');
  err.name = 'AbortError';
  return err;
};

const throwIfAborted = (signal?: AbortSignal): void => {
  if (signal?.aborted) {
    throw createAbortError();
  }
};

const isUnauthorizedDownloadError = (error: any): boolean => {
  const msg = String(error?.message ?? error ?? '');
  const code = String(error?.code ?? '');
  return (
    error?.status === 401 ||
    error?.response?.status === 401 ||
    /\b401\b/.test(msg) ||
    (code === 'UnableToDownload' && /\b401\b/.test(msg)) ||
    msg.toLowerCase().includes('unauthorized')
  );
};

const sanitizeCacheFileName = (fileName: string, callId: number | string): string => {
  const decoded = safeDecodeUriComponent(fileName);
  const leaf = decoded.trim().split('/').pop()?.split('\\').pop()?.split('?')[0] ?? '';
  const sanitized = leaf.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').trim();
  return sanitized || `Call-${callId}`;
};

const applyResolvedExtension = (fileName: string, ext: string): string => {
  const currentExt = extractAudioExtension(fileName);
  if (currentExt === ext) {
    return fileName;
  }
  const base = currentExt ? fileName.slice(0, -currentExt.length) : fileName;
  return `${base}${ext}`;
};

const readHeaderBytes = (file: File, maxBytes: number = 32): Uint8Array | null => {
  let handle: FileHandle | null = null;
  try {
    handle = file.open(FileMode.ReadOnly);
    return handle.readBytes(maxBytes);
  } catch {
    return null;
  } finally {
    try {
      handle?.close();
    } catch {
      // ignore close errors
    }
  }
};

export const downloadRecordingToCacheWithMeta = async (
  callId: number | string,
  fileName: string,
  options?: DownloadRecordingOptions,
): Promise<DownloadedRecordingResult> => {
  throwIfAborted(options?.signal);

  const cacheDirectory = new Directory(
    Paths.cache,
    'call-recordings',
  );

  cacheDirectory.create({
    idempotent: true,
    intermediates: true,
  });

  const sanitizedName = sanitizeCacheFileName(fileName, callId);
  const cachedFile = new File(
    cacheDirectory,
    sanitizedName,
  );

  if (cachedFile.exists) {
    console.log(
      '[CallRecordings] Deleting old cached file =>',
      cachedFile.uri,
    );
    cachedFile.delete();
  }

  let token = store.getState().auth.accessToken;
  if (!token) {
    try {
      token = await refreshAuthSession();
    } catch {
      throw new Error('Authentication token is missing.');
    }
  }

  throwIfAborted(options?.signal);

  const url = `${API_ENDPOINTS.CALL_DETAILS.DOWNLOAD_RECORDING}?callId=${encodeURIComponent(String(callId))}`;

  console.log(
    '[CallRecordings] Downloading =>',
    url,
  );

  const attemptDownload = async (authToken: string): Promise<File> => {
    return File.downloadFileAsync(
      url,
      cachedFile,
      {
        idempotent: true,
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
        signal: options?.signal,
      },
    );
  };

  let downloadedFile: File;
  try {
    downloadedFile = await attemptDownload(token);
  } catch (error: any) {
    if (options?.signal?.aborted || error?.name === 'AbortError') {
      if (cachedFile.exists) {
        try {
          cachedFile.delete();
        } catch {
          // ignore cleanup error
        }
      }
      throw createAbortError();
    }

    if (isUnauthorizedDownloadError(error)) {
      const newToken = await refreshAuthSession();
      throwIfAborted(options?.signal);
      downloadedFile = await attemptDownload(newToken);
    } else {
      throw error;
    }
  }

  if (options?.signal?.aborted) {
    if (downloadedFile.exists) {
      try {
        downloadedFile.delete();
      } catch {
        // ignore cleanup error
      }
    }
    throw createAbortError();
  }

  if (!downloadedFile.exists || !downloadedFile.size || downloadedFile.size <= 0) {
    if (downloadedFile.exists) {
      try {
        downloadedFile.delete();
      } catch {
        // ignore cleanup error
      }
    }
    throw new Error('Downloaded recording file is empty.');
  }

  const fileMimeType =
    typeof downloadedFile.type === 'string' && downloadedFile.type.trim().length > 0
      ? downloadedFile.type.trim()
      : null;

  const headerBytes = readHeaderBytes(downloadedFile, 32);
  const detectedExt = headerBytes ? detectAudioExtensionFromHeader(headerBytes) : null;
  const effectiveContentType = fileMimeType ?? options?.contentTypeHint ?? null;
  const resolvedExt = resolveAudioExtension({
    detectedExt,
    contentType: effectiveContentType,
    fileName: sanitizedName,
  });

  if (resolvedExt) {
    const finalName = applyResolvedExtension(sanitizedName, resolvedExt);
    if (finalName !== downloadedFile.name) {
      const existingTarget = new File(cacheDirectory, finalName);
      if (existingTarget.exists) {
        existingTarget.delete();
      }
      downloadedFile.rename(finalName);
    }
  }

  console.log(
    '[CallRecordings] Downloaded =>',
    downloadedFile.uri,
    { size: downloadedFile.size, detectedExt, mime: effectiveContentType },
  );

  return {
    uri: downloadedFile.uri,
    fileName: downloadedFile.name,
    extension: resolvedExt ?? extractAudioExtension(downloadedFile.name),
    detectedExt,
    contentType: effectiveContentType,
    size: downloadedFile.size,
  };
};

export const downloadRecordingToCache = async (
  callId: number | string,
  fileName: string,
  options?: DownloadRecordingOptions,
): Promise<string> => {
  const result = await downloadRecordingToCacheWithMeta(callId, fileName, options);
  return result.uri;
};