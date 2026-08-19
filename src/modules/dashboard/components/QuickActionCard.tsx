import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
} from 'react-native';

import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface Props {
  title: string;

  icon: React.ComponentProps<
    typeof MaterialIcons
  >['name'];

  onPress?: () => void;
}

export default function QuickActionCard({
  title,
  icon,
  onPress,
}: Props) {
  return (
    <TouchableOpacity
  style={styles.card}
  activeOpacity={0.8}
  onPress={onPress}
>
      <MaterialIcons
        name={icon}
        size={30}
        color="#FF8A3D"
      />

      <Text style={styles.title}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 100,
    height: 100,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
  },

  title: {
    marginTop: 10,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    color: '#111827',
  },
});