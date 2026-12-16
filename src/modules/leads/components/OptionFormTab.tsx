import React, { useRef, useState } from 'react';
import { Platform, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import * as DocumentPicker from 'expo-document-picker';
import { OptionFormFile } from '../types/leadForm';
import {
  isIosPickingInProgressError,
  normalizeIosDocumentAsset,
} from '../../../utils/iosDocumentPicker';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

interface Props {
  optionFile: OptionFormFile | null | undefined;
  setOptionFile: (file: OptionFormFile | null) => void;
}

const formatSize = (bytes?: number | null): string => {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function OptionFormTab({ optionFile, setOptionFile }: Props) {
  const [fileError, setFileError] = useState('');
  const isPickingRef = useRef(false);

  const handlePickFile = async () => {
    if (Platform.OS === 'ios' && isPickingRef.current) {
      return;
    }
    if (Platform.OS === 'ios') {
      isPickingRef.current = true;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'image/jpeg',
          'image/png',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const rawAsset = result.assets[0];
      const asset = Platform.OS === 'ios'
        ? normalizeIosDocumentAsset(rawAsset, 'option_form')
        : rawAsset;

      if (asset.size && asset.size > MAX_FILE_SIZE) {
        setFileError('File size must be 10 MB or less.');
        return;
      }

      setFileError('');
      setOptionFile({
        uri: asset.uri,
        name: asset.name || 'option_form',
        mimeType: asset.mimeType || 'application/octet-stream',
        size: asset.size ?? null,
        isExisting: false,
      });
    } catch (err) {
      if (isIosPickingInProgressError(err)) {
        return;
      }
      console.warn('[OptionFormTab] DocumentPicker error:', err);
      setFileError('Unable to select file. Please try again.');
    } finally {
      if (Platform.OS === 'ios') {
        isPickingRef.current = false;
      }
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <View style={styles.headerIcon}>
          <MaterialIcons name="description" size={20} color="#2563EB" />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={styles.headerTitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Option Form Attachment
          </Text>
          <Text
            style={styles.headerSubtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Upload option form document
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={[styles.uploadBox, fileError ? styles.uploadBoxError : null]}
        onPress={handlePickFile}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityLabel="Select option form file"
      >
        <View style={styles.uploadIconCircle}>
          <MaterialIcons name="cloud-upload" size={28} color="#2563EB" />
        </View>
        <Text
          style={styles.uploadTitle}
          numberOfLines={2}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {optionFile ? optionFile.name : 'Tap to select Option Form file'}
        </Text>
        {optionFile?.size ? (
          <Text
            style={styles.fileSizeText}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            {formatSize(optionFile.size)}
          </Text>
        ) : (
          <Text
            style={styles.uploadHint}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            PDF, DOCX, JPG, PNG up to 10 MB
          </Text>
        )}

        {optionFile && (
          <TouchableOpacity
            style={styles.removeBtn}
            onPress={() => {
              setOptionFile(null);
              setFileError('');
            }}
            activeOpacity={0.7}
            hitSlop={
              Platform.OS === 'ios'
                ? { top: 8, bottom: 8, left: 8, right: 8 }
                : undefined
            }
            accessibilityRole="button"
            accessibilityLabel="Remove file"
          >
            <MaterialIcons name="delete-outline" size={15} color="#DC2626" />
            <Text
              style={styles.removeBtnText}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              Remove file
            </Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>

      {Boolean(fileError) && (
        <Text
          style={styles.errorText}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          {fileError}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 35,
  },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  headerIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#172126',
  },
  headerSubtitle: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  uploadBox: {
    padding: 24,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#D1D5DB',
    borderRadius: 14,
    backgroundColor: '#F9FAFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadBoxError: {
    borderColor: '#DC2626',
    backgroundColor: '#FEF2F2',
  },
  uploadIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  uploadTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    textAlign: 'center',
  },
  uploadHint: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 4,
    textAlign: 'center',
  },
  fileSizeText: {
    fontSize: 11.5,
    color: '#4B5563',
    marginTop: 4,
    fontWeight: '600',
  },
  removeBtn: {
    marginTop: 14,
    minHeight: Platform.OS === 'ios' ? 44 : undefined,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
  },
  removeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#DC2626',
  },
  errorText: {
    marginTop: 8,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#DC2626',
  },
});
