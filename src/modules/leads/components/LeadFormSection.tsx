import React from 'react';

import {
  View,
  Text,
  StyleSheet,
} from 'react-native';

interface Props {
  title: string;
  children: React.ReactNode;
}

export default function LeadFormSection({
  title,
  children,
}: Props) {
  return (
    <View style={styles.container}>

      <View style={styles.titleRow}>

        <View style={styles.titleIcon}>
          <View style={styles.titleAccent} />
        </View>

        <Text style={styles.title}>
          {title}
        </Text>

      </View>

      <View style={styles.divider} />

      <View style={styles.content}>
        {children}
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',

    marginHorizontal: 16,
    marginBottom: 14,

    borderRadius: 18,

    paddingHorizontal: 15,
    paddingTop: 15,
    paddingBottom: 8,

    borderWidth: 1,
    borderColor: '#E8ECEE',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.035,
    shadowRadius: 6,

    elevation: 1,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',

    marginBottom: 12,
  },

  titleIcon: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: '#EAF7F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },

  titleAccent: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#128C7E',
  },

  title: {
    flex: 1,
    fontSize: 14,
    fontWeight: '800',
    color: '#172126',
  },

  divider: {
    height: 1,
    backgroundColor: '#F0F2F3',
    marginBottom: 12,
  },

  content: {
    width: '100%',
  },
});