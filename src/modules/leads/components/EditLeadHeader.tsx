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
        style={styles.backButton}
        activeOpacity={0.7}
      >
        <MaterialIcons
          name="arrow-back"
          size={21}
          color="#172126"
        />
      </TouchableOpacity>

      <View style={styles.titleContainer}>
        <Text
          style={styles.title}
          numberOfLines={1}
        >
          {title}
        </Text>

        <Text style={styles.subtitle}>
          Lead Information
        </Text>
      </View>

      {showSaveIcon ? (
        <TouchableOpacity
          // This submits the lead (create/update); mobile draft saving is not implemented.
          onPress={onSavePress}
          style={styles.saveButton}
          activeOpacity={0.75}
        >
          <MaterialIcons
            name="save"
            size={20}
            color= "#596AF0"
          />
        </TouchableOpacity>
      ) : (
        <View style={styles.rightSpacer} />
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 70,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF0F2',
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#F4F6F7',
    alignItems: 'center',
    justifyContent: 'center',
  },

  titleContainer: {
    flex: 1,
    marginLeft: 12,
    marginRight: 10,
  },

  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172126',
  },

  subtitle: {
    marginTop: 3,
    fontSize: 11,
    color: '#728995',
  },

  saveButton: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#EAF7F0',
    alignItems: 'center',
    justifyContent: 'center',
  },

  rightSpacer: {
    width: 42,
  },
});