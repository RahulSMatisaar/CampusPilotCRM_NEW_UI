import React from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

import { showToast } from '../../../components/Toast';

interface Props {
  activeTab: string;
  onChange: (tab: string) => void;
  lockedTabs?: string[];
  onLockedPress?: () => void;
}

export default function EditLeadTabs({
  activeTab,
  onChange,
  lockedTabs = [],
  onLockedPress,
}: Props) {
  const isLocked = (tab: string) =>
    lockedTabs.includes(tab);

  const handlePress = (
    tab: string,
    label: string,
  ) => {
    if (isLocked(tab)) {
      const message =
        tab === 'academic'
          ? 'Please complete Student Details first.'
          : 'Please complete Academic Details first.';

      onLockedPress?.();
      if (!onLockedPress) showToast(message);
      return;
    }

    onChange(tab);
  };

  return (
    <View style={styles.container}>
      {/* =========================
          STUDENT
      ========================== */}
      <TouchableOpacity
        style={[
          styles.tab,
          isLocked('student') && styles.lockedTab,
          activeTab === 'student' &&
            styles.activeTab,
        ]}
        onPress={() =>
          handlePress('student', 'Student')
        }
        activeOpacity={0.8}
        disabled={activeTab === 'student'}
      >
        <MaterialIcons
          name="person-outline"
          size={17}
          color={
            activeTab === 'student'
              ? '#FFFFFF'
              : '#7A858B'
          }
        />

        <Text
          style={[
            styles.text,
            activeTab === 'student' &&
              styles.activeText,
          ]}
        >
          Student
        </Text>
      </TouchableOpacity>

      {/* =========================
          ACADEMIC
      ========================== */}
      <TouchableOpacity
        style={[
          styles.tab,
          isLocked('academic') && styles.lockedTab,
          activeTab === 'academic' &&
            styles.activeTab,
        ]}
        onPress={() =>
          handlePress('academic', 'Academic')
        }
        activeOpacity={0.8}
        disabled={activeTab === 'academic'}
      >
        <MaterialIcons
          name="school"
          size={17}
          color={
            activeTab === 'academic'
              ? '#FFFFFF'
              : '#7A858B'
          }
        />

        <Text
          style={[
            styles.text,
            activeTab === 'academic' &&
              styles.activeText,
          ]}
        >
          Academic
        </Text>
      </TouchableOpacity>

      {/* =========================
          DOCUMENTS
      ========================== */}
      <TouchableOpacity
        style={[
          styles.tab,
          isLocked('documents') && styles.lockedTab,
          activeTab === 'documents' &&
            styles.activeTab,
        ]}
        onPress={() =>
          handlePress('documents', 'Documents')
        }
        activeOpacity={0.8}
        disabled={activeTab === 'documents'}
      >
        <MaterialIcons
          name="description"
          size={17}
          color={
            activeTab === 'documents'
              ? '#FFFFFF'
              : '#7A858B'
          }
        />

        <Text
          style={[
            styles.text,
            activeTab === 'documents' &&
              styles.activeText,
          ]}
        >
          Documents
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 14,
    marginBottom: 14,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECEE',
  },

  tab: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 4,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },

  activeTab: {
    backgroundColor: '#596AF0',
  },

  lockedTab: {
    opacity: 0.45,
  },

  text: {
    marginLeft: 5,
    fontSize: 11,
    fontWeight: '700',
    color: '#7A858B',
  },

  activeText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});