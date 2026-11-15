import React, { useCallback, useState } from 'react';
import { dialerService, SimCardInfo } from '../services/dialerService';
import { leadCallService, CallableLead } from '../services/leadCallService';
import SimSelectionModal from '../components/SimSelectionModal';

export function useSimCall() {
  const [visible, setVisible] = useState(false);
  const [simCards, setSimCards] = useState<SimCardInfo[]>([]);
  const [currentLead, setCurrentLead] = useState<CallableLead | null>(null);

  const startCallWithSimCheck = useCallback(async (lead: CallableLead) => {
    if (!lead || !lead.studentMobile) {
      console.warn('[useSimCall] Cannot start call: lead mobile is missing');
      return;
    }

    try {
      const sims = await dialerService.getSimCards();

      if (sims && sims.length > 1) {
        // Multi-SIM device: show SIM 1, SIM 2 option
        setSimCards(sims);
        setCurrentLead(lead);
        setVisible(true);
      } else {
        // Single SIM or fallback: do direct call immediately without going to dialer
        const simSlot = sims && sims.length === 1 ? sims[0].simSlotIndex : undefined;
        await leadCallService.startCall(lead, {
          direct: true,
          simSlotIndex: simSlot,
        });
      }
    } catch (error) {
      console.warn('[useSimCall] Error determining SIMs, falling back to direct call:', error);
      await leadCallService.startCall(lead, { direct: true });
    }
  }, []);

  const handleSelectSim = useCallback(async (sim: SimCardInfo) => {
    setVisible(false);
    if (currentLead) {
      try {
        await leadCallService.startCall(currentLead, {
          direct: true,
          simSlotIndex: sim.simSlotIndex,
        });
      } catch (error) {
        console.warn('[useSimCall] Error starting call with selected SIM:', error);
      } finally {
        setCurrentLead(null);
      }
    }
  }, [currentLead]);

  const handleClose = useCallback(() => {
    setVisible(false);
    setCurrentLead(null);
  }, []);

  const SimPickerModalComponent = useCallback(() => {
    if (!visible) return null;
    return (
      <SimSelectionModal
        visible={visible}
        simCards={simCards}
        phoneNumber={currentLead?.studentMobile || ''}
        contactName={currentLead?.studentName}
        onSelectSim={handleSelectSim}
        onClose={handleClose}
      />
    );
  }, [visible, simCards, currentLead, handleSelectSim, handleClose]);

  return {
    startCallWithSimCheck,
    SimPickerModalComponent,
  };
}
