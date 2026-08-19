import React from 'react';
import {
  View,
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';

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
      >
        <Text
          style={[
            styles.text,
            activeTab === 'student' &&
              styles.activeText,
          ]}
        >
          Student Details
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
      >
        <Text
          style={[
            styles.text,
            activeTab === 'academic' &&
              styles.activeText,
          ]}
        >
          Academic Details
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
      >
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
  marginHorizontal: 12,
  marginTop: 12,
  marginBottom: 12,
  padding: 4,
  borderRadius: 12,
},

  tab: {
  flex: 1,
  paddingVertical: 12,
  alignItems: 'center',
  borderRadius: 10,
},

 activeTab: {
  flex: 1,
  backgroundColor: '#FF8A3D',
  borderRadius: 10,
  paddingVertical: 12,
  alignItems: 'center',
},
  text: {
  fontSize: 12,
  fontWeight: '600',
  color: '#64748B',
},

activeText: {
  color: '#FFFFFF',
  fontWeight: '700',
},
});