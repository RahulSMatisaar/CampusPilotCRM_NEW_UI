import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
} from 'react-native';

import EditLeadHeader from '../components/EditLeadHeader';
import EditLeadTabs from '../components/EditLeadTabs';
import StudentDetailsTab from '../components/StudentDetailsTab';
import AcademicDetailsTab from '../components/AcademicDetailsTab';
import DocumentDetailsTab from '../components/DocumentDetailsTab';
import { useRoute } from '@react-navigation/native';
import { leadsMockData } from '../mock/leadsMockData';

export default function EditLeadScreen() {
  const [activeTab, setActiveTab] =
    useState('student');

  const route = useRoute<any>();

  const lead = leadsMockData.find(
    item => item.id === route.params?.leadId
  );

  return (
    <View style={styles.container}>
     <EditLeadHeader
  title="Edit Lead"
/>

      <EditLeadTabs
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      <ScrollView
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'student' && (
          <StudentDetailsTab lead={lead} />
        )}

        {activeTab === 'academic' && (
          <AcademicDetailsTab />
        )}

        {activeTab === 'documents' && (
          <DocumentDetailsTab />
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.saveButton}>
          <Text style={styles.saveButtonText}>
            Edit Lead
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  footer: {
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },

  saveButton: {
    height: 52,
    borderRadius: 12,
    backgroundColor: '#FF8A3D',
    justifyContent: 'center',
    alignItems: 'center',
  },

  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});