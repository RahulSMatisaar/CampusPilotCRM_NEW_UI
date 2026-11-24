import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, Modal, FlatList } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { createLead, getLeadDropdowns, getLookupDropdown, getSubStatusesForStatus, DropdownResponse, DropdownOption } from '../../../api/leadApi';
import { showToast } from '../../../components/Toast';
import { store } from '../../../store';
import { getLeadEmailError, getStudentMobileError, getStudentNameError, normalizeStudentMobileInput } from '../utils/leadValidation';

export default function QuickLeadScreen({ navigation }: any) {
  const insets = useSafeAreaInsets();
  
  // Basic Info
  const [studentName, setStudentName] = useState('');
  const [studentMobile, setStudentMobile] = useState('');
  const [email, setEmail] = useState('');
  
  // Master Dropdowns
  const [dropdowns, setDropdowns] = useState<DropdownResponse>({});
  const [loadingDropdowns, setLoadingDropdowns] = useState(true);
  
  // Selected Values
  const [channelId, setChannelId] = useState<number>(0);
  const [sourceId, setSourceId] = useState<number>(0);
  const [sourceDataId, setSourceDataId] = useState<number>(0);
  const [programId, setProgramId] = useState<number>(0);
  const [courseId, setCourseId] = useState<number>(0);
  const [leadStatusMasterId, setLeadStatusMasterId] = useState<number>(0);
  const [subStatusId, setSubStatusId] = useState<number>(0);

  // Dependent Dropdowns (Cascading)
  const [courses, setCourses] = useState<DropdownOption[]>([]);
  const [sources, setSources] = useState<DropdownOption[]>([]);
  const [allSources, setAllSources] = useState<DropdownOption[]>([]);
  const [sourceDataList, setSourceDataList] = useState<DropdownOption[]>([]);
  const [subStatuses, setSubStatuses] = useState<DropdownOption[]>([]);
  const [loadingCourses, setLoadingCourses] = useState(false);
  const [loadingSources, setLoadingSources] = useState(false);
  const [loadingSourceData, setLoadingSourceData] = useState(false);
  const [loadingSubStatuses, setLoadingSubStatuses] = useState(false);

  // Picker Modal State
  const [pickerConfig, setPickerConfig] = useState<{
    visible: boolean;
    title: string;
    data: DropdownOption[];
    onSelect: (id: number) => void;
    selectedId: number;
  }>({ visible: false, title: '', data: [], onSelect: () => {}, selectedId: 0 });

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadInitialDropdowns();
  }, []);

  const loadInitialDropdowns = async () => {
    try {
      setLoadingDropdowns(true);
      const res = await getLeadDropdowns({ forceRefresh: true });
      setDropdowns(res);
    } catch (error) {
      showToast('Unable to load dropdown data.');
    } finally {
      setLoadingDropdowns(false);
    }
  };

  // Handle Program -> Course Cascading
  useEffect(() => {
    if (programId > 0) {
      setLoadingCourses(true);
      getLookupDropdown('Course', programId)
        .then((res) => setCourses(res || []))
        .catch(() => setCourses([]))
        .finally(() => setLoadingCourses(false));
    } else {
      setCourses([]);
      setCourseId(0);
    }
  }, [programId]);

  // Handle Status -> SubStatus Cascading
  useEffect(() => {
    if (leadStatusMasterId > 0) {
      setLoadingSubStatuses(true);
      getSubStatusesForStatus(leadStatusMasterId)
        .then((res) => setSubStatuses(res || []))
        .catch(() => setSubStatuses([]))
        .finally(() => setLoadingSubStatuses(false));
    } else {
      setSubStatuses([]);
      setSubStatusId(0);
    }
  }, [leadStatusMasterId]);

  // Load all sources across channels so Source is never empty
  useEffect(() => {
    let cancelled = false;
    const channels = dropdowns?.Channel?.data ?? [];
    const staticSources = dropdowns?.Source?.data ?? [];

    if (channels.length > 0) {
      Promise.all(
        channels.map((ch) => getLookupDropdown('Source', ch.id).catch(() => []))
      ).then((lists) => {
        if (cancelled) return;
        const seen = new Set<string>();
        const merged: DropdownOption[] = [];
        staticSources.forEach((s) => {
          const key = String(s.id);
          if (!seen.has(key)) {
            seen.add(key);
            merged.push(s);
          }
        });
        lists.forEach((list) => {
          list.forEach((item) => {
            const key = String(item.id);
            if (!seen.has(key)) {
              seen.add(key);
              merged.push(item);
            }
          });
        });
        setAllSources(merged);
        if (!channelId) {
          setSources(merged);
        }
      });
    } else if (staticSources.length > 0) {
      setAllSources(staticSources);
      if (!channelId) {
        setSources(staticSources);
      }
    }

    return () => { cancelled = true; };
  }, [dropdowns?.Channel?.data, dropdowns?.Source?.data]);

  // Channel -> Source: When channel is chosen, filter to channel sources or fall back to allSources
  useEffect(() => {
    let cancelled = false;
    setSourceId(0);

    if (!channelId) {
      setSources(allSources);
      setLoadingSources(false);
      return () => { cancelled = true; };
    }

    setLoadingSources(true);
    getLookupDropdown('Source', channelId)
      .then((options) => {
        if (!cancelled) {
          setSources(options && options.length > 0 ? options : allSources);
        }
      })
      .catch(() => {
        if (!cancelled) setSources(allSources);
      })
      .finally(() => {
        if (!cancelled) setLoadingSources(false);
      });

    return () => { cancelled = true; };
  }, [channelId, allSources]);

  // Source -> Source Data cascading
  useEffect(() => {
    let cancelled = false;
    const masterSourceData = (dropdowns?.SourceData?.data || dropdowns?.UniqueSource?.data || []) as DropdownOption[];

    if (!sourceId) {
      setSourceDataList(masterSourceData);
      setLoadingSourceData(false);
      return () => { cancelled = true; };
    }

    setLoadingSourceData(true);
    Promise.all([
      getLookupDropdown('SourceData', sourceId).catch(() => []),
      getLookupDropdown('UniqueSource', sourceId).catch(() => []),
    ])
      .then(([bySourceData, byUniqueSource]) => {
        if (cancelled) return;
        const lookupResults = [...bySourceData, ...byUniqueSource];
        setSourceDataList(lookupResults.length > 0 ? lookupResults : masterSourceData);
      })
      .catch(() => {
        if (!cancelled) setSourceDataList(masterSourceData);
      })
      .finally(() => {
        if (!cancelled) setLoadingSourceData(false);
      });

    return () => { cancelled = true; };
  }, [sourceId, dropdowns?.SourceData?.data, dropdowns?.UniqueSource?.data]);

  const openPicker = (
    title: string, 
    data: DropdownOption[] | null | undefined, 
    selectedId: number, 
    onSelect: (id: number) => void
  ) => {
    if (!data || data.length === 0) {
      showToast('No options available for this field.');
      return;
    }
    setPickerConfig({ visible: true, title, data, selectedId, onSelect });
  };

  const submit = async () => {
    const name = studentName.trim();
    const mobile = normalizeStudentMobileInput(studentMobile);
    const cleanEmail = email.trim();
    
    // Validations
    const nameError = getStudentNameError(name);
    if (nameError) return showToast(nameError);
    
    const mobileError = getStudentMobileError(mobile);
    if (mobileError) return showToast(mobileError);
    
    const emailError = getLeadEmailError(cleanEmail);
    if (emailError) return showToast(emailError);
    
    if (!programId) return showToast('Program is required.');
    if (!courseId) return showToast('Course is required.');
    if (!leadStatusMasterId) return showToast('Lead Status is required.');
    if (!subStatusId) return showToast('Sub-Status is required.');

    const leadOwnerId = Number(store.getState().auth.user?.loginId) || 0;
    if (!leadOwnerId) return showToast('Unable to identify the signed-in counselor. Please sign in again.');

    setSaving(true);
    try {
      const payload: any = {
        studentName: name,
        studentMobile: mobile,
        parentMobile: '',
        email: cleanEmail,
        stateId: null, // 👈 Changed to null
        cityId: null,  // 👈 Changed to null
        districtId: null, // 👈 Changed to null
        talukaId: null,   // 👈 Changed to null
        casteId: null,    // 👈 Changed to null (Fixes Invalid CasteId)
        gender: null,     // 👈 Changed to null
        remarks: '',
        academic: {
          tenthPercentage: null, twelthPercentage: null, diplomaPercentage: null, graduationPercentage: null,
          hscPcmTotal: null, hscPmsTotal: null, jeeScore: null, cetPcmScore: null,
          diplomaStreamId: null, entranceExamId: null, entranceExamPercentile: null, lastInstitute: '', comment: '',
        },
        preferences: [
          {
            preferenceId: null,
            programId: programId,
            courseIds: [courseId],
            shiftId: null, admissionTypeId: null, admissionCategoryId: null, escalationCallId: null,
          }
        ],
        leadJourney: {
          channelId: channelId || null,
          sourceIds: sourceId ? [sourceId] : [],
          leadStatusMasterId: leadStatusMasterId,
          subStatusId: subStatusId,
          leadOwnerId, 
          sendEmail: false, sendSms: false,
          enquiredForId: null, notes: '', uniqueSourceId: sourceDataId || null, nextActionAt: null,
        },
        leadDocuments: [],
        submittedDocumentTypeIds: [],
      };

      await createLead(payload);
      showToast('Quick lead added successfully');
      navigation.goBack();
    } catch (error: any) {
      showToast(error?.response?.data?.message ?? error?.message ?? 'Unable to add quick lead');
    } finally {
      setSaving(false);
    }
  };

  const getDropdownName = (list: DropdownOption[] | null | undefined, id: number) => {
    if (!list) return '';
    const found = list.find((o) => Number(o.id) === id);
    return found ? found.name : '';
  };

  if (loadingDropdowns) {
    return (
      <SafeAreaView style={styles.loadingContainer} edges={['bottom']}>
        <ActivityIndicator size="large" color="#596AF0" />
        <Text style={styles.loadingText}>Loading form...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.keyboardContainer} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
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
        {/* BASIC INFO */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>STUDENT / PROSPECT DETAILS</Text>
          
          <Text style={styles.label}>Student name <Text style={styles.required}>*</Text></Text>
          <TextInput value={studentName} onChangeText={setStudentName} placeholder="Student Name" autoCapitalize="words" style={styles.input} returnKeyType="next" />
          
          <Text style={styles.label}>Email <Text style={styles.optional}>(optional)</Text></Text>
          <TextInput value={email} onChangeText={setEmail} placeholder="Email" keyboardType="email-address" autoCapitalize="none" style={styles.input} returnKeyType="next" />
          
          <Text style={styles.label}>Student mobile <Text style={styles.required}>*</Text></Text>
          <TextInput value={studentMobile} onChangeText={v => setStudentMobile(normalizeStudentMobileInput(v))} placeholder="Mobile Number" keyboardType="phone-pad" style={styles.input} maxLength={10} returnKeyType="done" />
        </View>

        {/* ATTRIBUTION & ACADEMIC */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>ATTRIBUTION & ACADEMIC PREFERENCES</Text>
          
          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>Channel</Text>
              <TouchableOpacity style={styles.pickerInput} onPress={() => openPicker('Channel', dropdowns.Channel?.data, channelId, setChannelId)}>
                <Text style={[styles.pickerText, !channelId && styles.placeholderText]} numberOfLines={1}>
                  {getDropdownName(dropdowns.Channel?.data, channelId) || 'Select Channel'}
                </Text>
                <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
              </TouchableOpacity>
            </View>

            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.label}>Source</Text>
              <TouchableOpacity style={styles.pickerInput} onPress={() => openPicker('Source', sources, sourceId, setSourceId)}>
                {loadingSources ? (
                  <ActivityIndicator size="small" color="#8A91A2" />
                ) : (
                  <>
                    <Text style={[styles.pickerText, !sourceId && styles.placeholderText]} numberOfLines={1}>
                      {getDropdownName(sources, sourceId) || 'Select Source'}
                    </Text>
                    <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>

          <View style={{ marginBottom: 4 }}>
            <Text style={styles.label}>Source Data</Text>
            <TouchableOpacity style={styles.pickerInput} onPress={() => openPicker('Source Data', sourceDataList, sourceDataId, setSourceDataId)}>
              {loadingSourceData ? (
                <ActivityIndicator size="small" color="#8A91A2" />
              ) : (
                <>
                  <Text style={[styles.pickerText, !sourceDataId && styles.placeholderText]} numberOfLines={1}>
                    {getDropdownName(sourceDataList, sourceDataId) || 'Select Source Data'}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>Program <Text style={styles.required}>*</Text></Text>
              <TouchableOpacity style={styles.pickerInput} onPress={() => openPicker('Program', dropdowns.Program?.data, programId, setProgramId)}>
                <Text style={[styles.pickerText, !programId && styles.placeholderText]} numberOfLines={1}>
                  {getDropdownName(dropdowns.Program?.data, programId) || 'Select Program'}
                </Text>
                <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
              </TouchableOpacity>
            </View>

            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.label}>Course <Text style={styles.required}>*</Text></Text>
              <TouchableOpacity 
                style={[styles.pickerInput, !programId && styles.disabledInput]} 
                onPress={() => programId ? openPicker('Course', courses, courseId, setCourseId) : showToast('Select Program first')}
                disabled={loadingCourses}
              >
                {loadingCourses ? (
                  <ActivityIndicator size="small" color="#8A91A2" />
                ) : (
                  <>
                    <Text style={[styles.pickerText, !courseId && styles.placeholderText]} numberOfLines={1}>
                      {getDropdownName(courses, courseId) || 'Select Course'}
                    </Text>
                    <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* LEAD STAGE */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>LEAD STAGE & STATUS</Text>
          
          <View style={styles.row}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={styles.label}>Lead Status <Text style={styles.required}>*</Text></Text>
              <TouchableOpacity style={styles.pickerInput} onPress={() => openPicker('Lead Status', dropdowns.LeadStatus?.data, leadStatusMasterId, setLeadStatusMasterId)}>
                <Text style={[styles.pickerText, !leadStatusMasterId && styles.placeholderText]} numberOfLines={1}>
                  {getDropdownName(dropdowns.LeadStatus?.data, leadStatusMasterId) || 'Select Status'}
                </Text>
                <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
              </TouchableOpacity>
            </View>

            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={styles.label}>Sub-Status <Text style={styles.required}>*</Text></Text>
              <TouchableOpacity 
                style={[styles.pickerInput, !leadStatusMasterId && styles.disabledInput]} 
                onPress={() => leadStatusMasterId ? openPicker('Sub-Status', subStatuses, subStatusId, setSubStatusId) : showToast('Select Status first')}
                disabled={loadingSubStatuses}
              >
                {loadingSubStatuses ? (
                  <ActivityIndicator size="small" color="#8A91A2" />
                ) : (
                  <>
                    <Text style={[styles.pickerText, !subStatusId && styles.placeholderText]} numberOfLines={1}>
                      {getDropdownName(subStatuses, subStatusId) || 'Select Status First'}
                    </Text>
                    <MaterialIcons name="keyboard-arrow-down" size={20} color="#8A91A2" />
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        <TouchableOpacity style={[styles.submit, saving && { opacity: 0.65 }]} onPress={submit} disabled={saving} activeOpacity={0.85}>
          {saving ? <ActivityIndicator color="#FFFFFF" /> : <><MaterialIcons name="person-add" size={18} color="#FFFFFF" /><Text style={styles.submitText}>Add Quick Lead</Text></>}
        </TouchableOpacity>
      </ScrollView>

      {/* DROPDOWN PICKER MODAL */}
      <Modal visible={pickerConfig.visible} transparent animationType="fade" onRequestClose={() => setPickerConfig(prev => ({ ...prev, visible: false }))}>
        <TouchableOpacity style={styles.modalBackdrop} activeOpacity={1} onPress={() => setPickerConfig(prev => ({ ...prev, visible: false }))}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{pickerConfig.title}</Text>
              <TouchableOpacity onPress={() => setPickerConfig(prev => ({ ...prev, visible: false }))}>
                <MaterialIcons name="close" size={20} color="#646B7B" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={pickerConfig.data}
              keyExtractor={(item) => String(item.id)}
              style={{ maxHeight: 300 }}
              renderItem={({ item }) => {
                const isSelected = Number(item.id) === pickerConfig.selectedId;
                return (
                  <TouchableOpacity 
                    style={[styles.modalRow, isSelected && styles.modalRowActive]} 
                    onPress={() => {
                      pickerConfig.onSelect(Number(item.id));
                      setPickerConfig(prev => ({ ...prev, visible: false }));
                    }}
                  >
                    <Text style={[styles.modalRowText, isSelected && styles.modalRowTextActive]}>{item.name}</Text>
                    {isSelected && <MaterialIcons name="check" size={18} color="#596AF0" />}
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        </TouchableOpacity>
      </Modal>
    </KeyboardAvoidingView>
  </SafeAreaView>
);
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F4F5FA' },
  keyboardContainer: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F4F5FA' },
  loadingText: { marginTop: 10, color: '#858B9B', fontSize: 13 },
  header: { backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#E9EAF0' },
  backButton: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#F4F5FA', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  title: { fontSize: 18, fontWeight: '700', color: '#252A3A' },
  subtitle: { marginTop: 3, fontSize: 11, color: '#858B9B' },
  content: { padding: 16, paddingBottom: 32 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E8EAF1', marginBottom: 14 },
  sectionTitle: { fontSize: 11, fontWeight: '800', color: '#596174', letterSpacing: 0.5, marginBottom: 12 },
  row: { flexDirection: 'row', marginBottom: 4 },
  label: { fontSize: 12, fontWeight: '600', color: '#414858', marginBottom: 7, marginTop: 10 },
  required: { color: '#E05252' },
  optional: { color: '#9298A7', fontWeight: '400' },
  input: { minHeight: 46, borderWidth: 1, borderColor: '#E1E5ED', borderRadius: 9, paddingHorizontal: 12, fontSize: 14, color: '#252A3A', backgroundColor: '#FFFFFF' },
  pickerInput: { minHeight: 46, borderWidth: 1, borderColor: '#E1E5ED', borderRadius: 9, paddingHorizontal: 12, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  disabledInput: { backgroundColor: '#F5F6FA', opacity: 0.7 },
  pickerText: { fontSize: 14, color: '#252A3A', flex: 1, marginRight: 8 },
  placeholderText: { color: '#9298A7' },
  submit: { marginTop: 10, minHeight: 48, borderRadius: 11, backgroundColor: '#596AF0', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(20, 22, 30, 0.45)', justifyContent: 'center', paddingHorizontal: 24 },
  modalSheet: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, maxHeight: '75%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  modalTitle: { fontSize: 15, fontWeight: '700', color: '#252A3A' },
  modalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 10, borderRadius: 9 },
  modalRowActive: { backgroundColor: '#EEF0FF' },
  modalRowText: { fontSize: 14, color: '#414858', fontWeight: '500' },
  modalRowTextActive: { color: '#596AF0', fontWeight: '700' },
});
