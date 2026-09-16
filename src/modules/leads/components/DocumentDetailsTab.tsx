import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import { DropdownResponse } from '../../../api/leadApi';
import { LeadFormState } from '../types/leadForm';

interface Props {
  form: LeadFormState;
  dropdowns: DropdownResponse;
  updateDocuments: (ids: number[]) => void;
}

export default function DocumentDetailsTab({
  form,
  dropdowns,
  updateDocuments,
}: Props) {
  const documents =
    dropdowns?.DocumentType?.success &&
    dropdowns.DocumentType.data
      ? dropdowns.DocumentType.data
      : [];

  const toggleDocument = (id: number) => {
    const exists =
      form.submittedDocumentTypeIds.includes(id);

    if (exists) {
      updateDocuments(
        form.submittedDocumentTypeIds.filter(
          (item) => item !== id,
        ),
      );
    } else {
      updateDocuments([
        ...form.submittedDocumentTypeIds,
        id,
      ]);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.sectionTitle}>
        Submitted Documents
      </Text>

      {documents.map((document) => {
        const checked =
          form.submittedDocumentTypeIds.includes(
            document.id,
          );

        return (
          <TouchableOpacity
            key={document.id}
            style={styles.documentRow}
            activeOpacity={0.7}
            onPress={() =>
              toggleDocument(document.id)
            }
          >
            <View
              style={[
                styles.checkbox,
                checked && styles.checked,
              ]}
            >
              {checked && (
                <MaterialIcons
                  name="check"
                  size={16}
                  color="#FFFFFF"
                />
              )}
            </View>

            <Text style={styles.documentText}>
              {document.name}
            </Text>
          </TouchableOpacity>
        );
      })}

      {documents.length === 0 && (
        <Text style={styles.empty}>
          No document types available.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
    paddingBottom: 30,
  },

  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 16,
  },

  documentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },

  checkbox: {
    width: 22,
    height: 22,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    borderRadius: 6,
    marginRight: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },

  checked: {
    backgroundColor: '#FF8A3D',
    borderColor: '#FF8A3D',
  },

  documentText: {
    flex: 1,
    fontSize: 14,
    color: '#111827',
  },

  empty: {
    textAlign: 'center',
    color: '#94A3B8',
    paddingVertical: 30,
  },
});