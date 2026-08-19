import React from 'react';
import {
  View,
  FlatList,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import WhatsAppFilters from '../components/WhatsAppFilters';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { SafeAreaView } from 'react-native-safe-area-context';
import WhatsAppHeader from '../components/WhatsAppHeader';
import ConversationCard from '../components/ConversationCard';

import { whatsappMockData } from '../mock/whatsappMockData';

export default function WhatsAppScreen({
  navigation,
}: any) {
  return (
    <SafeAreaView
    style={{ flex: 1 }}
    edges={['top']}
  >
    <View style={styles.container}>
      <WhatsAppHeader navigation={navigation} />
     <WhatsAppFilters />

      <FlatList
    data={whatsappMockData}
    keyExtractor={(item) => item.id}
    renderItem={({ item }) => (
      <ConversationCard conversation={item} />
    )}
  />
       <TouchableOpacity style={styles.fab}>
    <MaterialIcons
      name="chat"
      size={26}
      color="#FFFFFF"
    />
      </TouchableOpacity>
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },

  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#25D366',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 5,
  },
});