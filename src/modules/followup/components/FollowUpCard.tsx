import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { FollowUp } from '../types/followUp.types';
import { isFollowUpDone } from '../services/followUpApi';

type Props = {
  item: FollowUp;
  busy?: boolean;
  onDone: (item: FollowUp) => void;
  onReopen: (item: FollowUp) => void;
  onReschedule: (item: FollowUp) => void;
  onOpenLead: (item: FollowUp) => void;
};
const BLUE = '#344DB5';
const isDone = (item: FollowUp) => isFollowUpDone(item);
const formatTime = (value?: string) => {
  if (!value) return '';
  const [hour, minute] = value.split(':').map(Number);
  const date = new Date(); date.setHours(hour || 0, minute || 0, 0, 0);
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
};
function Action({ label, icon, onPress, disabled, primary }: { label: string; icon: any; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  return <TouchableOpacity disabled={disabled} onPress={onPress} style={[styles.action, primary && styles.primary, disabled && { opacity: 0.5 }]}><MaterialIcons name={icon} size={14} color={primary ? '#fff' : '#475569'} /><Text style={[styles.actionText, primary && styles.primaryText]}>{label}</Text></TouchableOpacity>;
}
export default function FollowUpCard({ item, busy = false, onDone, onReopen, onReschedule, onOpenLead }: Props) {
  const done = isDone(item);
  return <View style={[styles.card, done && styles.doneCard]}>
    <View style={styles.top}>
      <View style={[styles.statusDot, done && styles.doneDot]}>{done ? <MaterialIcons name="check" size={13} color="#fff" /> : null}</View>
      <View style={styles.body}>
        <View style={styles.timeLine}><Text style={styles.time}>{formatTime(item.scheduledTime)}</Text><Text style={styles.type}>{item.communicationTypeName ?? 'Follow-up'}</Text><View style={{ flex: 1 }} /><Text style={[styles.status, done ? styles.doneStatus : item.status === 'DueToday' ? styles.dueStatus : styles.upcomingStatus]}>{done ? 'Done' : item.status === 'DueToday' ? 'Due today' : item.status === 'Upcoming' ? 'Upcoming' : item.status}</Text></View>
        <Text style={[styles.name, done && styles.muted]}>{item.lead?.studentName ?? `Lead #${item.leadId}`}</Text>
        <Text style={styles.meta} numberOfLines={1}>{[item.lead?.preferredCourse, item.lead?.leadOwner].filter(Boolean).join(' · ') || item.lead?.studentMobile || ''}</Text>
        {!!item.remark && <Text style={styles.remark}>Scheduled: {item.remark}</Text>}
        {done && !!(item.completionRemark ?? item.doneRemark) && <Text style={styles.remark}>Completed: {item.completionRemark ?? item.doneRemark}</Text>}
      </View>
    </View>
    <View style={styles.actions}>{done ? <Action label="Reopen" icon="refresh" onPress={() => onReopen(item)} disabled={busy} /> : <><Action label="Reschedule" icon="event" onPress={() => onReschedule(item)} disabled={busy} /><Action label="Mark as done" icon="check" onPress={() => onDone(item)} disabled={busy} primary /></>}<Action label="Open lead" icon="open-in-new" onPress={() => onOpenLead(item)} disabled={busy} /></View>
    {busy && <View style={styles.busy}><ActivityIndicator color={BLUE} /></View>}
  </View>;
}
const styles = StyleSheet.create({
  card: {
     backgroundColor: '#fff', 
     borderRadius: 12, 
     padding: 11,
      borderWidth: 1,
       borderColor: '#E8ECF4',
        marginBottom: 8,
         overflow: 'hidden' 
        },
     
  doneCard: { 
    backgroundColor: '#FBFCFE' 
  }, 
  top: { 
    flexDirection: 'row',
     gap: 9 
    },
   statusDot: {
     width: 18,
    height: 18,
     borderRadius: 9, 
     borderWidth: 1, 
     borderColor: '#D6DDEB', 
     alignItems: 'center', 
     justifyContent: 'center', 
     marginTop: 1 
    }, 
    doneDot: {
       backgroundColor: '#13A66A',
        borderColor: '#13A66A'
       },
    body: {
       flex: 1
       }, 
       timeLine: {
         flexDirection: 'row',
        alignItems: 'center', 
        gap: 6
       }, 
       time: { 
        fontSize: 11, 
        fontWeight: '800', 
        color: BLUE },
    type: { 
      fontSize: 9,
      color: '#596579',
      backgroundColor: '#F0F3F9', 
      borderRadius: 5, 
      overflow: 'hidden', 
      paddingHorizontal: 6, 
      paddingVertical: 3 
    }, 
    status: { 
      fontSize: 9, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, overflow: 'hidden' }, doneStatus: { color: '#07865A', backgroundColor: '#DDF8EC' }, dueStatus: { color: '#2449C4', backgroundColor: '#E8EEFF' }, upcomingStatus: { color: '#8A5B00', backgroundColor: '#FFF3D7' }, name: { color: '#263248', fontSize: 12, fontWeight: '800', marginTop: 5 }, muted: { color: '#9AA3B2' }, meta: { color: '#8992A5', fontSize: 10, marginTop: 2 }, remark: { color: '#657086', fontSize: 11, marginTop: 6, backgroundColor: '#F7F9FC', borderRadius: 7, padding: 8 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, marginLeft: 27 }, action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderColor: '#E0E5EF', borderRadius: 7, paddingHorizontal: 8, paddingVertical: 7 }, primary: { backgroundColor: BLUE, borderColor: BLUE }, actionText: { fontSize: 10, color: '#475569', fontWeight: '600' }, primaryText: { color: '#fff' }, busy: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' },
});
