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
        <View style={styles.titleAccent} />

        <Text style={styles.title}>
          {title}
        </Text>
      </View>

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
    marginBottom: 10,

    borderRadius: 12,

    paddingHorizontal: 13,
    paddingTop: 12,
    paddingBottom: 13,

    borderWidth: 1,
    borderColor: '#E7E9EF',

    shadowColor: '#000000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.025,
    shadowRadius: 5,

    elevation: 1,
  },

  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',

    marginBottom: 12,
  },

  titleAccent: {
    width: 3,
    height: 15,

    borderRadius: 2,

    backgroundColor: '#596AF0',

    marginRight: 7,
  },

  title: {
    fontSize: 13,
    fontWeight: '700',
    color: '#252A3A',
  },

  content: {
    width: '100%',
  },
});