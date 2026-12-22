import React from 'react';
import {
  Platform,
  View,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
} from 'react-native';
import Modal from '../../../components/TrackedModal';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import type { SimCardInfo } from '../services/dialerService';

interface Props {
  visible: boolean;
  type: 'SINGLE_SIM' | 'DUAL_SIM';
  registeredMobile: string;
  displayRegisteredNumber: string;
  activeSims: SimCardInfo[];
  leadName?: string;
  leadMobile: string;
  onConfirmSim: (sim: SimCardInfo) => void;
  onClose: () => void;
}

export default function SimVerificationModal({
  visible,
  type,
  displayRegisteredNumber,
  activeSims,
  leadName,
  leadMobile,
  onConfirmSim,
  onClose,
}: Props) {
  if (!visible) return null;

  const isSingle = type === 'SINGLE_SIM';

  return (
    <Modal
      transparent
      animationType="fade"
      visible={visible}
      presentationStyle={Platform.OS === 'ios' ? 'overFullScreen' : undefined}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.container}>
              {/* HEADER */}
              <View style={styles.header}>
                <View style={styles.iconCircle}>
                  <MaterialIcons name="verified-user" size={20} color="#4F46E5" />
                </View>
                <View style={styles.headerTextContainer}>
                  <Text style={styles.title}>
                    {isSingle ? 'Verify Registered SIM' : 'Select Registered SIM'}
                  </Text>
                  <Text style={styles.subtitle} numberOfLines={1}>
                    Calling {leadName ? `${leadName} (${leadMobile})` : leadMobile}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={onClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <MaterialIcons name="close" size={20} color="#7C8496" />
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />

              {/* REGISTERED NUMBER INFO BANNER */}
              <View style={styles.infoBanner}>
                <MaterialIcons name="info-outline" size={18} color="#4F46E5" style={styles.bannerIcon} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.bannerTitle}>Your Registered Number:</Text>
                  <Text style={styles.bannerNumber}>{displayRegisteredNumber}</Text>
                  <Text style={styles.bannerDesc}>
                    {isSingle
                      ? 'Android cannot automatically read your SIM number from the carrier. Please confirm that this SIM is your registered number.'
                      : 'Please select which SIM corresponds to your registered number so calls are never placed from the wrong SIM.'}
                  </Text>
                </View>
              </View>

              {/* SIM OPTIONS */}
              <View style={styles.simList}>
                {activeSims.map((sim, index) => {
                  const simNumber = sim.simSlotIndex + 1;
                  const label = `SIM ${simNumber}`;
                  const details = sim.carrierName || sim.displayName || `Slot ${simNumber}`;

                  return (
                    <TouchableOpacity
                      key={sim.subscriptionId ?? index}
                      style={styles.simItem}
                      activeOpacity={0.7}
                      onPress={() => onConfirmSim(sim)}
                    >
                      <View style={styles.simIconBox}>
                        <MaterialIcons name="sim-card" size={22} color="#596AF0" />
                        <View style={styles.simBadge}>
                          <Text style={styles.simBadgeText}>{simNumber}</Text>
                        </View>
                      </View>

                      <View style={styles.simInfo}>
                        <Text style={styles.simTitle}>{label}</Text>
                        <Text style={styles.simSubtitle} numberOfLines={1}>
                          {details}
                        </Text>
                      </View>

                      <View style={styles.callActionButton}>
                        <MaterialIcons name="check" size={18} color="#18A66A" />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* CANCEL BUTTON */}
              <TouchableOpacity
                style={styles.cancelButton}
                activeOpacity={0.7}
                onPress={onClose}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  container: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    elevation: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTextContainer: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E2238',
  },
  subtitle: {
    fontSize: 12,
    color: '#7C8496',
    marginTop: 2,
  },
  closeButton: {
    padding: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#EAECEF',
    marginVertical: 14,
  },
  infoBanner: {
    flexDirection: 'row',
    backgroundColor: '#F5F7FF',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E0E7FF',
  },
  bannerIcon: {
    marginRight: 8,
    marginTop: 2,
  },
  bannerTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4B5563',
  },
  bannerNumber: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 2,
  },
  bannerDesc: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 4,
    lineHeight: 15,
  },
  simList: {
    gap: 10,
  },
  simItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FD',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E8EAF1',
  },
  simIconBox: {
    position: 'relative',
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EEF0FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  simBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    backgroundColor: '#596AF0',
    borderRadius: 6,
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  simBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  simInfo: {
    flex: 1,
  },
  simTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E2238',
  },
  simSubtitle: {
    fontSize: 12,
    color: '#7C8496',
    marginTop: 2,
  },
  callActionButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#E9F8F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    marginTop: 14,
    paddingVertical: 12,
    alignItems: 'center',
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#697080',
  },
});
