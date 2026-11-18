import React, { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { leadCallService, type CallableLead } from '../services/leadCallService';
import {
  registeredSimService,
  type SimEvaluationResult,
} from '../services/registeredSimService';
import { dialerService, type SimCardInfo } from '../services/dialerService';
import SimVerificationModal from '../components/SimVerificationModal';

export function useSimCall() {
  const [verificationModalVisible, setVerificationModalVisible] = useState(false);
  const [evaluationData, setEvaluationData] = useState<
    Extract<SimEvaluationResult, { status: 'CONFIRMATION_REQUIRED' }> | null
  >(null);
  const [currentLead, setCurrentLead] = useState<CallableLead | null>(null);

  const startCallWithSimCheck = useCallback(async (lead: CallableLead) => {
    if (!lead || !lead.studentMobile) {
      console.warn('[useSimCall] Cannot start call: lead mobile is missing');
      return;
    }

    try {
      // 1. Evaluate active SIMs against the logged-in user's registered mobile number
      const evaluation = await registeredSimService.evaluateSimForCall();

      if (evaluation.status === 'MATCHED') {
        // Case A: Exact phone number match or verified mapping confirmed.
        // Direct outgoing call through the matched SIM immediately (zero popup/chooser).
        await leadCallService.startCall(lead, {
          direct: true,
          simSlotIndex: evaluation.simSlotIndex,
          subscriptionId: evaluation.subscriptionId,
        });
        return;
      }

      if (evaluation.status === 'NO_REGISTERED_NUMBER') {
        Alert.alert(
          'Registered Mobile Required',
          evaluation.message,
          [{ text: 'OK' }],
        );
        return;
      }

      if (
        evaluation.status === 'NO_ACTIVE_SIM' ||
        evaluation.status === 'MISMATCH'
      ) {
        // Scenario 2, 3 & 4: Registered SIM not available or removed.
        // Never fall back to default SIM. Block outgoing call completely.
        Alert.alert(
          'Registered SIM Not Available',
          'Your registered mobile number does not match any active SIM card in this phone. Please insert your registered SIM card to make calls through LeadNest.',
          [{ text: 'OK' }],
        );
        return;
      }

      if (evaluation.status === 'CONFIRMATION_REQUIRED') {
        // Scenario 5: Carrier restricts phone number from Android.
        // Prompt user once to confirm which SIM corresponds to their registered mobile.
        setCurrentLead(lead);
        setEvaluationData(evaluation);
        setVerificationModalVisible(true);
        return;
      }
    } catch (error: any) {
      console.warn('[useSimCall] Error initiating call:', error);
      Alert.alert(
        'Call Error',
        error?.message || 'Could not place outgoing call. Please verify your SIM status and try again.',
      );
    }
  }, []);

  const handleConfirmSim = useCallback(
    async (sim: SimCardInfo) => {
      setVerificationModalVisible(false);
      if (evaluationData && currentLead) {
        try {
          // Revalidate active SIM subscriptions before placing the call
          const freshSims = await dialerService.getSimCards();
          const targetSim = freshSims.find(
            (s: SimCardInfo) =>
              s.subscriptionId === sim.subscriptionId ||
              s.simSlotIndex === sim.simSlotIndex,
          );

          if (!targetSim) {
            Alert.alert(
              'Registered SIM Not Available',
              'Your registered mobile number does not match any active SIM card in this phone. Please insert your registered SIM card to make calls through LeadNest.',
              [{ text: 'OK' }],
            );
            return;
          }

          // Persist the verified mapping so subsequent calls dial directly without prompting
          registeredSimService.saveVerifiedSimMapping(
            targetSim,
            evaluationData.registeredMobile,
          );

          await leadCallService.startCall(currentLead, {
            direct: true,
            simSlotIndex: targetSim.simSlotIndex,
            subscriptionId: targetSim.subscriptionId,
          });
        } catch (error) {
          console.warn('[useSimCall] Error starting call with verified SIM:', error);
        } finally {
          setCurrentLead(null);
          setEvaluationData(null);
        }
      }
    },
    [evaluationData, currentLead],
  );

  const handleCloseModal = useCallback(() => {
    setVerificationModalVisible(false);
    setCurrentLead(null);
    setEvaluationData(null);
  }, []);

  const SimPickerModalComponent = useCallback(() => {
    if (!verificationModalVisible || !evaluationData) return null;
    return (
      <SimVerificationModal
        visible={verificationModalVisible}
        type={evaluationData.type}
        registeredMobile={evaluationData.registeredMobile}
        displayRegisteredNumber={evaluationData.displayRegisteredNumber}
        activeSims={evaluationData.activeSims}
        leadName={currentLead?.studentName}
        leadMobile={currentLead?.studentMobile || ''}
        onConfirmSim={handleConfirmSim}
        onClose={handleCloseModal}
      />
    );
  }, [
    verificationModalVisible,
    evaluationData,
    currentLead,
    handleConfirmSim,
    handleCloseModal,
  ]);

  return {
    startCallWithSimCheck,
    SimPickerModalComponent,
  };
}
