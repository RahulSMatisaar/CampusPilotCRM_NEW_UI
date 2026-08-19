import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Text,
} from 'react-native';
import { useRoute } from '@react-navigation/native';

import EditLeadHeader from '../components/EditLeadHeader';
import EditLeadTabs from '../components/EditLeadTabs';
import StudentDetailsTab from '../components/StudentDetailsTab';
import AcademicDetailsTab from '../components/AcademicDetailsTab';
import DocumentDetailsTab from '../components/DocumentDetailsTab';

export default function AddLeadScreen() {
  const route = useRoute<any>();

  const [activeTab, setActiveTab] = useState('student');

  // Form state
  const [lead,] = useState({
    name: route.params?.name ?? '',
    phone: route.params?.phone ?? '',
    email: route.params?.email ?? '',
    gender: '',
    program: '',
    status: '',
    source: '',
  });

  return (
    <View style={styles.container}>
      <EditLeadHeader title="Add Lead" />

      <EditLeadTabs
        activeTab={activeTab}
        onChange={setActiveTab}
      />

      <ScrollView showsVerticalScrollIndicator={false}>
        {activeTab === 'student' && (
          <StudentDetailsTab
            lead={lead}
           
          />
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
            Add Lead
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