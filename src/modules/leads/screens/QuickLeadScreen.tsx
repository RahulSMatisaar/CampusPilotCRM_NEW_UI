import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { quickLeadApi } from '../../../api/leadApi';
import { showToast } from '../../../components/Toast';
import { getStudentMobileError, getStudentNameError, normalizeStudentMobileInput } from '../utils/leadValidation';

export default function QuickLeadScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  const [studentName, setStudentName] = useState('');
  const [studentMobile, setStudentMobile] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const name = studentName.trim();
    const mobile = normalizeStudentMobileInput(studentMobile);
    const cleanEmail = email.trim();
    const nameError = getStudentNameError(name);
    if (nameError) return showToast(nameError);
    const mobileError = getStudentMobileError(mobile);
    if (mobileError) return showToast(mobileError);
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return showToast('Enter a valid email address');
    setSaving(true);
    try {
      await quickLeadApi({ studentName: name, studentMobile: mobile, email: cleanEmail });
      showToast('Quick lead added successfully');
      navigation.goBack();
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? error?.message ?? 'Unable to add quick lead');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()} accessibilityLabel="Go back">
          <MaterialIcons name="arrow-back" size={22} color="#242A3A" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Add Quick Lead</Text>
          <Text style={styles.subtitle}>Capture the essential details to create a lead</Text>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.label}>Student name <Text style={styles.required}>*</Text></Text>
          <TextInput value={studentName} onChangeText={setStudentName} placeholder="Enter student name" autoCapitalize="words" style={styles.input} returnKeyType="next" />
          <Text style={styles.label}>Student mobile <Text style={styles.required}>*</Text></Text>
          <TextInput value={studentMobile} onChangeText={v => setStudentMobile(normalizeStudentMobileInput(v))} placeholder="Mobile number (up to 15 digits)" keyboardType="phone-pad" style={styles.input} maxLength={16} returnKeyType="next" />
          <Text style={styles.label}>Email <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput value={email} onChangeText={setEmail} placeholder="Enter email address" keyboardType="email-address" autoCapitalize="none" style={styles.input} returnKeyType="done" />
        </View>
        <TouchableOpacity style={[styles.submit, saving && { opacity: 0.65 }]} onPress={submit} disabled={saving} activeOpacity={0.85}>
          {saving ? <ActivityIndicator color="#FFFFFF" /> : <><MaterialIcons name="person-add" size={18} color="#FFFFFF" /><Text style={styles.submitText}>Add Quick Lead</Text></>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F5FA' },
  header: { backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#E9EAF0' },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F4F5FA', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  title: { fontSize: 18, fontWeight: '700', color: '#252A3A' },
  subtitle: { marginTop: 3, fontSize: 11, color: '#858B9B' },
  content: { padding: 16, paddingBottom: 32 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E8EAF1' },
  label: { fontSize: 12, fontWeight: '600', color: '#414858', marginBottom: 7, marginTop: 10 },
  required: { color: '#E05252' },
  optional: { color: '#9298A7', fontWeight: '400' },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#E1E5ED', borderRadius: 9, paddingHorizontal: 12, fontSize: 14, color: '#252A3A', backgroundColor: '#FFFFFF' },
  submit: { marginTop: 16, minHeight: 48, borderRadius: 11, backgroundColor: '#596AF0', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
