import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { getLeadDropdowns, DropdownOption } from '../../../api/leadApi';

interface Props {
  leadDocuments?: any[];
  submittedDocumentTypeIds?: any[] | string;
}

export default function SubmittedDocumentsCard({ leadDocuments, submittedDocumentTypeIds }: Props) {
  const [documentOptions, setDocumentOptions] = useState<DropdownOption[]>([]);

  useEffect(() => {
    let isMounted = true;
    getLeadDropdowns().then(data => {
      if (isMounted) {
        setDocumentOptions(data.DocumentSubmitted?.data || []);
      }
    }).catch(console.warn);
    return () => { isMounted = false; };
  }, []);

  const rawSubmitted = Array.isArray(submittedDocumentTypeIds)
    ? submittedDocumentTypeIds
    : typeof submittedDocumentTypeIds === 'string'
      ? submittedDocumentTypeIds.split(',').map(value => value.trim()).filter(Boolean)
      : [];
  const submittedRecordNames = rawSubmitted
    .map((entry: any) => {
      if (entry && typeof entry === 'object') {
        const directName = entry.name ?? entry.Name ?? entry.documentName ?? entry.DocumentName ?? entry.documentTypeName ?? entry.DocumentTypeName;
        if (directName) return String(directName);
        const id = entry.documentTypeId ?? entry.DocumentTypeId ?? entry.documentId ?? entry.DocumentId ?? entry.id ?? entry.Id;
        return documentOptions.find(option => String(option.id) === String(id))?.name;
      }
      return documentOptions.find(option => String(option.id) === String(entry))?.name;
    })
    .filter((name): name is string => Boolean(name));

  const attachments = leadDocuments || [];

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIcon}>
          <MaterialIcons name="folder" size={18} color="#596AF0" />
        </View>
        
        <View style={{ flex: 1, minWidth: Platform.OS === 'ios' ? 0 : undefined }}>
          <Text
            style={styles.sectionTitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Submitted Documents
          </Text>
          <Text
            style={styles.sectionSubtitle}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            Files and records
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      {/* Attachments */}
      <View style={styles.row}>
        <Text
          style={styles.label}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Option Form - Attachment
        </Text>
        {attachments.length === 0 ? (
          <Text
            style={styles.emptyValue}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            --
          </Text>
        ) : (
          attachments.map((doc, index) => (
            <Text
              key={index}
              style={styles.value}
              maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
            >
              {doc.originalFileName || doc.documentTypeName || doc.fileName || 'File'}
            </Text>
          ))
        )}
      </View>

      <View style={styles.divider} />

      {/* Submitted Records */}
      <View style={styles.row}>
        <Text
          style={styles.label}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
        >
          Submitted Records
        </Text>
        {submittedRecordNames.length === 0 ? (
          <Text
            style={styles.emptyValue}
            maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.25 : undefined}
          >
            --
          </Text>
        ) : (
          <View style={styles.chipsContainer}>
            {submittedRecordNames.map((name, index) => (
              <View key={index} style={styles.chip}>
                <Text
                  style={styles.chipText}
                  maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
                >
                  {name}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 17,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#292E3E',
  },
  sectionSubtitle: {
    marginTop: 2,
    fontSize: 9.5,
    color: '#9298A7',
  },
  divider: {
    height: 1,
    backgroundColor: '#ECEEF3',
    marginTop: 14,
    marginBottom: 10,
  },
  row: {
    marginVertical: 2,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: '#596274',
    marginBottom: 6,
  },
  emptyValue: {
    fontSize: 12,
    color: '#9AA0AE',
    marginTop: 2,
  },
  value: {
    fontSize: 12,
    color: '#414858',
    fontWeight: '600',
    marginBottom: 4,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  chip: {
    backgroundColor: '#F4F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E3E5EC',
  },
  chipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#646B7B',
  },
});
