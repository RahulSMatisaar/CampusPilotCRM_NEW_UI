import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import type { DocumentPickerAsset } from 'expo-document-picker';

const IOS_EXTENSION_MIME_MAP: Record<string, string> = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  webp: 'image/webp',
  gif: 'image/gif',
  txt: 'text/plain',
  csv: 'text/csv',
  rtf: 'application/rtf',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
};

const IOS_MIME_EXTENSION_MAP: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/rtf': 'rtf',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/zip': 'zip',
};

const getExtension = (value?: string | null): string => {
  if (!value) return '';
  const clean = value.split('?')[0].split('#')[0];
  const lastDot = clean.lastIndexOf('.');
  if (lastDot < 0 || lastDot === clean.length - 1) return '';
  return clean.slice(lastDot + 1).toLowerCase();
};

const decodeFilenameIfEncoded = (name: string): string => {
  if (!/%[0-9A-Fa-f]{2}/.test(name)) {
    return name;
  }
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
};

export const ensureIosFileUri = (uri: string): string => {
  if (Platform.OS !== 'ios' || !uri) return uri;
  const trimmed = uri.trim();
  if (trimmed.startsWith('/')) {
    return `file://${trimmed}`;
  }
  return trimmed;
};

export const resolveIosMimeType = (
  name?: string | null,
  uri?: string | null,
  currentMimeType?: string | null,
): string => {
  const cleaned = currentMimeType?.trim() || '';
  if (Platform.OS !== 'ios') {
    return cleaned || 'application/octet-stream';
  }
  if (cleaned && cleaned !== 'application/octet-stream') {
    return cleaned;
  }
  const ext = getExtension(name) || getExtension(uri);
  return (ext ? IOS_EXTENSION_MIME_MAP[ext] : '') || 'application/octet-stream';
};

const ensureIosFilenameWithExtension = (
  rawName: string,
  uri?: string | null,
  mimeType?: string | null,
): string => {
  const decoded = decodeFilenameIfEncoded(rawName).replace(/\//g, '_').trim();
  if (!decoded) return decoded;
  if (getExtension(decoded)) return decoded;
  const extFromUri = getExtension(uri);
  const extFromMime = mimeType ? IOS_MIME_EXTENSION_MAP[mimeType.trim().toLowerCase()] : '';
  const ext = extFromUri || extFromMime;
  return ext ? `${decoded}.${ext}` : decoded;
};

export interface NormalizedDocumentAsset {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
}

/**
 * Normalizes a DocumentPickerAsset on iOS when `DocumentPickerModule` returns
 * percent-encoded names, fallback `application/octet-stream` MIME types, or a
 * pre-copy `size` of 0/undefined for iCloud or third-party Files providers.
 * Leaves non-iOS platforms untouched.
 */
export function normalizeIosDocumentAsset(
  asset: DocumentPickerAsset,
  fallbackName: string,
): NormalizedDocumentAsset {
  if (Platform.OS !== 'ios') {
    return {
      uri: asset.uri,
      name: asset.name || fallbackName,
      mimeType: asset.mimeType || 'application/octet-stream',
      size: asset.size,
    };
  }

  const normalizedUri = ensureIosFileUri(asset.uri);
  const rawName = asset.name?.trim()
    || normalizedUri.split('/').pop()?.split('?')[0]?.trim()
    || fallbackName;
  const decodedName = decodeFilenameIfEncoded(rawName).replace(/\//g, '_').trim() || fallbackName;

  let size = typeof asset.size === 'number' && asset.size > 0 ? asset.size : undefined;
  let fileType = '';

  if (normalizedUri && (size === undefined || !asset.mimeType || asset.mimeType === 'application/octet-stream')) {
    try {
      const copiedFile = new File(normalizedUri);
      if (copiedFile.exists) {
        if (size === undefined && typeof copiedFile.size === 'number' && copiedFile.size > 0) {
          size = copiedFile.size;
        }
        if (typeof copiedFile.type === 'string' && copiedFile.type.trim().length > 0) {
          fileType = copiedFile.type.trim();
        }
      }
    } catch {
      // Ignore FileSystem lookup failures and fall back to picker metadata.
    }
  }

  let mimeType = resolveIosMimeType(decodedName, normalizedUri, asset.mimeType);
  if (mimeType === 'application/octet-stream' && fileType) {
    mimeType = fileType;
  }

  const name = ensureIosFilenameWithExtension(decodedName, normalizedUri, mimeType) || fallbackName;

  return {
    uri: normalizedUri,
    name,
    mimeType,
    size: size ?? asset.size,
  };
}

/**
 * Normalizes a file payload before appending to FormData on iOS so `file://` URIs,
 * filenames with extensions, and MIME types (PDF, DOC, DOCX, JPG, PNG, etc.)
 * are always valid for RCTNetworking / NSURLSession.
 * Leaves non-iOS platforms untouched.
 */
export function normalizeIosUploadFile(
  file: { uri: string; name?: string | null; mimeType?: string | null; size?: number | null },
  fallbackName: string,
): { uri: string; name: string; mimeType: string; size?: number | null } {
  if (Platform.OS !== 'ios') {
    return {
      uri: file.uri,
      name: file.name || fallbackName,
      mimeType: file.mimeType || 'application/octet-stream',
      size: file.size,
    };
  }

  const normalizedUri = ensureIosFileUri(file.uri);
  const rawName = file.name?.trim()
    || normalizedUri.split('/').pop()?.split('?')[0]?.trim()
    || fallbackName;
  const mimeType = resolveIosMimeType(rawName, normalizedUri, file.mimeType);
  const name = ensureIosFilenameWithExtension(rawName, normalizedUri, mimeType) || fallbackName;

  return {
    uri: normalizedUri,
    name,
    mimeType,
    size: file.size,
  };
}

/**
 * Returns true when expo-document-picker on iOS rejects a duplicate call while
 * `UIDocumentPickerViewController` is already being presented.
 */
export function isIosPickingInProgressError(err: unknown): boolean {
  if (Platform.OS !== 'ios' || !err) return false;
  const record = err as { code?: unknown; message?: unknown };
  const code = typeof record.code === 'string' ? record.code : '';
  const message = typeof record.message === 'string' ? record.message : '';
  return (
    code === 'ERR_DOCUMENT_PICKER_IN_PROGRESS'
    || /picking in progress/i.test(message)
  );
}
