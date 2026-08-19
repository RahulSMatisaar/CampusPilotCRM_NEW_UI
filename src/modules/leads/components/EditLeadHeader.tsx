import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';

import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';

interface Props {
  title: string;
  showSaveIcon?: boolean;
  onSavePress?: () => void;
}

export default function EditLeadHeader({
  title,
  showSaveIcon = true,
  onSavePress,
}: Props) {
  const navigation = useNavigation<any>();

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={() => navigation.goBack()}
      >
        <MaterialIcons
          name="arrow-back"
          size={24}
          color="#111827"
        />
      </TouchableOpacity>

      <Text style={styles.title}>
        {title}
      </Text>

      {showSaveIcon ? (
        <TouchableOpacity onPress={onSavePress}>
          <MaterialIcons
            name="save"
            size={22}
            color="#FF8A3D"
          />
        </TouchableOpacity>
      ) : (
        <View style={{ width: 22 }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 60,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },

  title: {
    flex: 1,
    marginLeft: 12,
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
});