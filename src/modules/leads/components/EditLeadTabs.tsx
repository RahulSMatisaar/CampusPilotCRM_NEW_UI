import React from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
  Alert,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Props {
  activeTab: string;
  onChange: (tab: string) => void;
  lockedTabs?: string[];
}

export default function EditLeadTabs({
  activeTab,
  onChange,
  lockedTabs = [],
}: Props) {
  const handlePress = (
    tab: string,
    label: string,
  ) => {
    if (lockedTabs.includes(tab)) {
      Alert.alert(
        'Complete previous steps',
        `Please complete ${
          tab === 'academic'
            ? 'Student Details'
            : 'Academic Details'
        } first before opening ${label}.`,
      );
      return;
    }
    onChange(tab);
  };

  const isLocked = (tab: string) =>
    lockedTabs.includes(tab);

  return (
    <View style={styles.container}>

      <TouchableOpacity
        style={[
          styles.tab,
          activeTab === 'student' &&
            styles.activeTab,
        ]}
        onPress={() =>
          handlePress('student', 'Student')
        }
        activeOpacity={0.8}
      >
        <MaterialIcons
          name="person-outline"
          size={17}
          color={
            activeTab === 'student'
              ? '#FFFFFF'
              : isLocked('student')
              ? '#C2C8CC'
              : '#7A858B'
          }
        />

        <Text
          style={[
            styles.text,
            activeTab === 'student' &&
              styles.activeText,
            isLocked('student') &&
              styles.lockedText,
          ]}
        >
          Student
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tab,
          activeTab === 'academic' &&
            styles.activeTab,
        ]}
        onPress={() =>
          handlePress('academic', 'Academic')
        }
        activeOpacity={0.8}
      >
        <MaterialIcons
          name="school"
          size={17}
          color={
            activeTab === 'academic'
              ? '#FFFFFF'
              : isLocked('academic')
              ? '#C2C8CC'
              : '#7A858B'
          }
        />

        <Text
          style={[
            styles.text,
            activeTab === 'academic' &&
              styles.activeText,
            isLocked('academic') &&
              styles.lockedText,
          ]}
        >
          Academic
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.tab,
          activeTab === 'documents' &&
            styles.activeTab,
        ]}
        onPress={() =>
          handlePress('documents', 'Documents')
        }
        activeOpacity={0.8}
      >
        <MaterialIcons
          name="description"
          size={17}
          color={
            activeTab === 'documents'
              ? '#FFFFFF'
              : isLocked('documents')
              ? '#C2C8CC'
              : '#7A858B'
          }
        />

        <Text
          style={[
            styles.text,
            activeTab === 'documents' &&
              styles.activeText,
            isLocked('documents') &&
              styles.lockedText,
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

  lockedText: {
    color: '#C2C8CC',
  },
});