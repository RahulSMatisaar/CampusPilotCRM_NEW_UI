import React from 'react';
import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

interface Props {
  lead: any;
  authUserId?: number;
  onStatusChanged?: () => void;
}

export default function LeadDetails({
  lead,
}: Props) {
  /* =======================================================
     PRESENTATIONAL ITEM
  ======================================================= */

  const DetailItem = ({
    icon,
    label,
    value,
  }: {
    icon: string;
    label: string;
    value: any;
  }) => (
    <View style={styles.item}>
      <View style={styles.iconBox}>
        <MaterialIcons
          name={icon}
          size={17}
          color="#596AF0"
        />
      </View>

      <View style={styles.itemContent}>
        <Text style={styles.label}>
          {label}
        </Text>

        <Text
          style={styles.value}
          numberOfLines={3}
        >
          {value || '--'}
        </Text>
      </View>
    </View>
  );

  /* =======================================================
     RENDER
  ======================================================= */

  return (
    <View style={styles.container}>
      {/* ============================================
          CONTACT INFORMATION
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="person-outline"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Contact Information
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              Student and parent details
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          <DetailItem
            icon="person-outline"
            label="Student Name"
            value={lead.studentName}
          />

          <DetailItem
            icon="email"
            label="Email"
            value={lead.email}
          />

          <DetailItem
            icon="phone"
            label="Student Mobile"
            value={lead.studentMobile}
          />

          <DetailItem
            icon="phone"
            label="Parent Mobile"
            value={lead.parentMobile}
          />
        </View>
      </View>

      {/* ============================================
          LEAD JOURNEY
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="trending-up"
              size={18}
              color="#596AF0"
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              Lead Journey
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              Current lead ownership and timeline
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.grid}>
          <DetailItem
            icon="person"
            label="Lead Owner"
            value={
              lead.leadJourney
                ?.leadOwnerName
            }
          />

          <DetailItem
            icon="share"
            label="Channel"
            value={
              lead.leadJourney
                ?.channelName
            }
          />

          <DetailItem
            icon="language"
            label="Source"
            value={
              lead.leadJourney?.sourceNames?.join(
                ', ',
              )
            }
          />

          <DetailItem
            icon="event"
            label="Next Follow-up"
            value={
              lead.leadJourney?.nextActionAt
            }
          />
        </View>
      </View>

      {/* ============================================
          REMARKS
      ============================================ */}
      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View style={styles.sectionIcon}>
            <MaterialIcons
              name="notes"
              size={18}
              color="#596AF0"
            />
          </View>

          <View>
            <Text style={styles.sectionTitle}>
              Remarks
            </Text>

            <Text
              style={styles.sectionSubtitle}
            >
              Additional information
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <View style={styles.remarksBox}>
          <Text style={styles.remarksText}>
            {lead.remarks || '--'}
          </Text>
        </View>
      </View>
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  container: {
    paddingBottom: 8,
  },

  card: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 17,
    padding: 15,
    borderWidth: 1,
    borderColor: '#E8EAF1',
    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.035,
    shadowRadius: 7,
    elevation: 1,
  },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },

  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#292E3E',
  },

  sectionSubtitle: {
    marginTop: 2,
    fontSize: 9.5,
    color: '#9298A7',
  },

  divider: {
    height: 1,
    backgroundColor: '#ECEEF3',
    marginTop: 14,
    marginBottom: 2,
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },

  item: {
    width: '50%',
    flexDirection: 'row',
    paddingTop: 14,
    paddingRight: 10,
  },

  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#F5F6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  itemContent: {
    flex: 1,
    minWidth: 0,
  },

  label: {
    fontSize: 8.5,
    fontWeight: '700',
    color: '#9AA0AE',
    letterSpacing: 0.35,
  },

  value: {
    marginTop: 3,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '600',
    color: '#414858',
    flexShrink: 1,
  },

  remarksBox: {
    marginTop: 12,
    backgroundColor: '#F7F8FA',
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#ECEEF2',
  },

  remarksText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#596274',
  },
});
