import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

export default function LeadSummaryCard({
  lead,
}: any) {
  return (
    <View style={styles.card}>

      {/* TOP PROFILE */}
      <View style={styles.topRow}>

        <View style={styles.avatar}>
          <MaterialIcons
            name="person"
            size={28}
            color="#596AF0"
          />
        </View>

        <View style={styles.nameContainer}>
          <Text
            style={styles.name}
            numberOfLines={1}
          >
            {lead.studentName || '--'}
          </Text>

          <View style={styles.contactRow}>
            <MaterialIcons
              name="phone"
              size={14}
              color="#7C8496"
            />

            <Text style={styles.mobile}>
              {lead.studentMobile || '--'}
            </Text>
          </View>

          <View style={styles.contactRow}>
            <MaterialIcons
              name="email"
              size={14}
              color="#7C8496"
            />

            <Text
              style={styles.email}
              numberOfLines={1}
            >
              {lead.email || '--'}
            </Text>
          </View>
        </View>

        {/* LEAD AGE */}
        <View style={styles.ageBadge}>
          <Text style={styles.ageLabel}>
            AGE
          </Text>

          <Text style={styles.ageText}>
            {lead.leadAgeInDays != null
              ? `${lead.leadAgeInDays}d`
              : '--'}
          </Text>
        </View>

      </View>

      {/* STATUS */}
      <View style={styles.statusRow}>

        <View style={styles.statusChip}>
          <View style={styles.statusDot} />

          <Text style={styles.statusText}>
            {lead.leadJourney?.leadStatusName || '--'}
          </Text>
        </View>

        <View style={styles.subStatusChip}>
          <Text style={styles.subStatusText}>
            {lead.leadJourney?.subStatusName || '--'}
          </Text>
        </View>

      </View>

      {/* DIVIDER */}
      <View style={styles.divider} />

      {/* FOOTER INFO */}
      <View style={styles.footer}>

        <View style={styles.footerItem}>
          <View style={styles.footerIcon}>
            <MaterialIcons
              name="person-outline"
              size={15}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.footerLabel}>
              LEAD OWNER
            </Text>

            <Text
              style={styles.footerValue}
              numberOfLines={1}
            >
              {lead.leadJourney?.leadOwnerName || '--'}
            </Text>
          </View>
        </View>

        <View style={styles.footerItem}>
          <View style={styles.footerIcon}>
            <MaterialIcons
              name="language"
              size={15}
              color="#596AF0"
            />
          </View>

          <View style={styles.sourceContainer}>
            <Text style={styles.footerLabel}>
              SOURCE
            </Text>

            <Text
              style={styles.footerValue}
              numberOfLines={1}
            >
              {lead.leadJourney?.sourceNames?.join(', ') || '--'}
            </Text>
          </View>
        </View>

      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 14,
    marginTop: 12,
    borderRadius: 18,
    padding: 16,

    borderWidth: 1,
    borderColor: '#E8EAF1',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.05,
    shadowRadius: 8,

    elevation: 2,
  },

  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },

  avatar: {
    width: 52,
    height: 52,
    borderRadius: 16,

    backgroundColor: '#EEF0FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginRight: 12,
  },

  nameContainer: {
    flex: 1,
    minWidth: 0,
  },

  name: {
    fontSize: 17,
    fontWeight: '700',
    color: '#252A3A',
  },

  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },

  mobile: {
    marginLeft: 6,
    fontSize: 12,
    color: '#596274',
  },

  email: {
    marginLeft: 6,
    fontSize: 12,
    color: '#7C8496',
    flexShrink: 1,
  },

  ageBadge: {
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',

    paddingHorizontal: 8,
    paddingVertical: 7,

    borderRadius: 12,
    backgroundColor: '#F4F5F9',
  },

  ageLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: '#9AA0AE',
    letterSpacing: 0.6,
  },

  ageText: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: '700',
    color: '#596274',
  },

  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
     flexWrap: 'wrap',
    marginTop: 16,
  },

  statusChip: {
    flexDirection: 'row',
    alignItems: 'center',

    backgroundColor: '#596AF0',

    paddingHorizontal: 11,
    paddingVertical: 7,

    borderRadius: 9,
  },

  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,

    backgroundColor: '#FFFFFF',

    marginRight: 6,
  },

  statusText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },

  subStatusChip: {
    marginLeft: 8,
    marginTop: 6,                 // ← space when wrapped
    maxWidth: '100%',  
    paddingHorizontal: 11,
    paddingVertical: 7,

    borderRadius: 9,

    backgroundColor: '#F4F5F9',

    borderWidth: 1,
    borderColor: '#E3E5EC',
  },

  subStatusText: {
    color: '#646B7B',
    fontSize: 11,
    fontWeight: '600',
  },

  divider: {
    height: 1,
    backgroundColor: '#ECEEF3',
    marginTop: 16,
  },

  footer: {
    flexDirection: 'row',
    marginTop: 14,
  },

  footerItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },

  footerIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,

    backgroundColor: '#F0F1FF',

    alignItems: 'center',
    justifyContent: 'center',

    marginRight: 8,
  },

  sourceContainer: {
    flex: 1,
    minWidth: 0,
  },

  footerLabel: {
    fontSize: 8,
    fontWeight: '700',
    color: '#9AA0AE',
    letterSpacing: 0.5,
  },

  footerValue: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600',
    color: '#454C5C',
  },
});