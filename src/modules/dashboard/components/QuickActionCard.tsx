import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  View,
} from 'react-native';

import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface Props {
  title: string;

  icon: React.ComponentProps<
    typeof MaterialIcons
  >['name'];

  onPress?: () => void;

  iconColor?: string;
  iconBackground?: string;
}

export default function QuickActionCard({
  title,
  icon,
  onPress,
  iconColor = '#6171F4',
  iconBackground = '#EEF0FF',
}: Props) {
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: iconBackground,
          },
        ]}
      >
        <MaterialIcons
          name={icon}
          size={15}
          color={iconColor}
        />
      </View>

      <Text
        style={styles.title}
        numberOfLines={1}
      >
        {title}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.5%',
    minHeight: 48,
    backgroundColor: '#FFFFFF',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E7E9EF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    marginBottom: 7,
  },

  iconContainer: {
    width: 25,
    height: 25,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },

  title: {
    flex: 1,
    fontSize: 10,
    fontWeight: '600',
    color: '#242938',
  },
});