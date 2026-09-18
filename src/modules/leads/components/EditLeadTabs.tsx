import React from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

export default function EditLeadTabs({
  activeTab,
  onChange,
}: any) {
  return (
    <View style={styles.container}>

      <TouchableOpacity
        style={[
          styles.tab,
          activeTab === 'student' &&
            styles.activeTab,
        ]}
        onPress={() =>
          onChange('student')
        }
        activeOpacity={0.8}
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

      <TouchableOpacity
        style={[
          styles.tab,
          activeTab === 'academic' &&
            styles.activeTab,
        ]}
        onPress={() =>
          onChange('academic')
        }
        activeOpacity={0.8}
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

      <TouchableOpacity
        style={[
          styles.tab,
          activeTab === 'documents' &&
            styles.activeTab,
        ]}
        onPress={() =>
          onChange('documents')
        }
        activeOpacity={0.8}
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