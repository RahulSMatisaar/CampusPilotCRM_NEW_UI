import {
  store,
} from '../store';

import baseApi from './baseApi';
import { ENV } from '../../config/env';
import {
  Directory,
  File,
  Paths,
} from 'expo-file-system';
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
      formData.append('recording', fileObj as any);
      formData.append('File', fileObj as any);
      formData.append('file', fileObj as any);
      formData.append('Audio', fileObj as any);
    }

    const token = store.getState().auth.accessToken;

    return baseApi.post(
      '/CallDetails/Create',
      formData,
      {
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
export const downloadRecordingToCache = async (
  callId: number,
  fileName: string,
): Promise<string> => {
  const cacheDirectory = new Directory(
    Paths.cache,
    'call-recordings',
  );

  cacheDirectory.create({
    idempotent: true,
    intermediates: true,
  });

  const cachedFile = new File(
    cacheDirectory,
    fileName,
  );

  if (cachedFile.exists) {
  console.log(
    '[CallRecordings] Deleting old cached file =>',
    cachedFile.uri,
  );

  cachedFile.delete();
}

  const token =
    store.getState().auth.accessToken;

  if (!token) {
    throw new Error(
      'Authentication token is missing.',
    );
  }

  const url =
    `${ENV.LEAD_API_URL}/CallDetails/DownloadRecording?callId=${callId}`;

  console.log(
    '[CallRecordings] Downloading =>',
    url,
  );

  const downloadedFile =
    await File.downloadFileAsync(
      url,
      cachedFile,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    );

  console.log(
    '[CallRecordings] Downloaded =>',
    downloadedFile.uri,
  );

  return downloadedFile.uri;
};