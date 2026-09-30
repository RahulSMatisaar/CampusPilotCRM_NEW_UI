import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

import { CallLead } from '../types/calling.types';

interface Props {
  lead: CallLead;
  onEdit: () => void;
  onDetails: () => void;
  onActivity: () => void;
  onWhatsApp: () => void;
}

export default function ExistingLeadActions({
  lead,
  onEdit,
  onDetails,
  onActivity,
  onWhatsApp,
}: Props) {
  return (
    <View style={styles.container}>

      {/* EMAIL */}
      <View style={styles.infoRow}>
        <View style={styles.infoIcon}>
          <MaterialIcons
            name="email"
            size={14}
            color="#596AF0"
          />
        </View>

        <View style={styles.infoBody}>
          <Text style={styles.infoLabel}>
            Email
          </Text>

          <Text
            style={styles.infoValue}
            numberOfLines={1}
          >
            {lead.email || '-'}
          </Text>
        </View>
      </View>

      {/* STATUS */}
      <View style={styles.infoRow}>
        <View style={styles.infoIcon}>
          <MaterialIcons
            name="flag"
            size={14}
            color="#596AF0"
          />
        </View>

        <View style={styles.infoBody}>
          <Text style={styles.infoLabel}>
            Status
          </Text>

          <Text
            style={styles.infoValue}
            numberOfLines={1}
          >
            {lead.status || 'New'}
          </Text>
        </View>
      </View>

      {/* DIVIDER */}
      <View style={styles.divider} />

      {/* ACTION ICONS */}
      <View style={styles.actionsRow}>

        <TouchableOpacity
          style={styles.actionButton}
          onPress={onEdit}
          activeOpacity={0.75}
        >
          <MaterialIcons
            name="edit"
            size={20}
            color="#596AF0"
          />
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        <TouchableOpacity
          style={styles.actionButton}
          onPress={onDetails}
          activeOpacity={0.75}
        >
          <MaterialIcons
            name="visibility"
            size={20}
            color="#596AF0"
          />
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        <TouchableOpacity
          style={styles.actionButton}
          onPress={onActivity}
          activeOpacity={0.75}
        >
          <MaterialIcons
            name="event-note"
            size={20}
            color="#596AF0"
          />
        </TouchableOpacity>

        <View style={styles.actionDivider} />

        <TouchableOpacity
          style={styles.actionButton}
          onPress={onWhatsApp}
          activeOpacity={0.75}
        >
          <MaterialCommunityIcons
            name="whatsapp"
            size={21}
            color="#25D366"
          />
        </TouchableOpacity>

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 16,
  },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',

    paddingVertical: 8,
  },

  infoIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginRight: 10,
  },

  infoBody: {
    flex: 1,
    minWidth: 0,
  },

  infoLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#9298A7',
    letterSpacing: 0.4,
    marginBottom: 2,
  },

  infoValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#252A3A',
  },

  divider: {
    height: 1,
    backgroundColor: '#EEF0F2',
    marginTop: 8,
    marginBottom: 10,
  },

  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',

    backgroundColor: '#F7F8FA',

    borderRadius: 12,

    borderWidth: 1,
    borderColor: '#E8EAF1',

    paddingVertical: 6,
  },

  actionButton: {
    flex: 1,
    minHeight: 40,

    alignItems: 'center',
    justifyContent: 'center',
  },

  actionDivider: {
    width: 1,
    height: 22,
    backgroundColor: '#E8EAF1',
  },
});