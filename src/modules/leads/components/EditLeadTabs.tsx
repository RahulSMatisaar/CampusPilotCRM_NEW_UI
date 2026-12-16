import React from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Platform,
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
    _label: string,
  ) => {
    if (isLocked(tab)) {
      const message =
        tab === 'academic'
          ? 'Please complete Student Details first.'
          : tab === 'documents'
            ? 'Please complete Academic Details first.'
            : 'Please complete Document Details first.';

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
        accessibilityRole="tab"
        accessibilityState={{
          selected: activeTab === 'student',
          disabled: isLocked('student'),
        }}
      >
        <MaterialIcons
          name="person-outline"
          size={15}
          color={
            activeTab === 'student'
              ? '#FFFFFF'
              : '#7A858B'
          }
        />

        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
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
        accessibilityRole="tab"
        accessibilityState={{
          selected: activeTab === 'academic',
          disabled: isLocked('academic'),
        }}
      >
        <MaterialIcons
          name="school"
          size={15}
          color={
            activeTab === 'academic'
              ? '#FFFFFF'
              : '#7A858B'
          }
        />

        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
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
        accessibilityRole="tab"
        accessibilityState={{
          selected: activeTab === 'documents',
          disabled: isLocked('documents'),
        }}
      >
        <MaterialIcons
          name="description"
          size={15}
          color={
            activeTab === 'documents'
              ? '#FFFFFF'
              : '#7A858B'
          }
        />

        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          style={[
            styles.text,
            activeTab === 'documents' &&
              styles.activeText,
          ]}
        >
          Docs
        </Text>
      </TouchableOpacity>

      {/* =========================
          OPTION FORM
      ========================== */}
      <TouchableOpacity
        style={[
          styles.tab,
          isLocked('option') && styles.lockedTab,
          activeTab === 'option' &&
            styles.activeTab,
        ]}
        onPress={() =>
          handlePress('option', 'Option Form')
        }
        activeOpacity={0.8}
        disabled={activeTab === 'option'}
        accessibilityRole="tab"
        accessibilityState={{
          selected: activeTab === 'option',
          disabled: isLocked('option'),
        }}
      >
        <MaterialIcons
          name="upload-file"
          size={15}
          color={
            activeTab === 'option'
              ? '#FFFFFF'
              : '#7A858B'
          }
        />

        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={Platform.OS === 'ios' ? 1.2 : undefined}
          style={[
            styles.text,
            activeTab === 'option' &&
              styles.activeText,
          ]}
        >
          Option
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 12,
    marginTop: 10,
    marginBottom: 10,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECEE',
  },

  tab: {
    flex: 1,
    minHeight: Platform.OS === 'ios' ? 44 : 42,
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
    marginLeft: 3,
    fontSize: 10.5,
    fontWeight: '700',
    color: '#7A858B',
  },

  activeText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
});