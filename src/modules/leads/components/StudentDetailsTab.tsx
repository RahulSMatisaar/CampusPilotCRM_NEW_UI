import React, { useState } from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';

import LeadTextField from './LeadTextField';
import LeadDropdown from './LeadDropdown';
import SelectionModal from './SelectionModal';

import {
  genderOptions,
  programOptions,
  statusOptions,
  shiftOptions,
  channelOptions,
  casteOptions,
  stateOptions,
  cityOptions,
  districtOptions,
  talukaOptions,
} from '../constants/editLeadOptions';

export default function StudentDetailsTab({
  lead,
}: any) {

  // Dropdown Values
  const [gender, setGender] = useState(
    lead?.gender || ''
  );

  const [program, setProgram] = useState(
    lead?.program || ''
  );

  const [status, setStatus] = useState(
    lead?.status || ''
  );

  const [shift, setShift] = useState(
    'Morning'
  );

  const [channel, setChannel] = useState(
    lead?.source || ''
  );

  const [caste, setCaste] = useState('');

  const [state, setState] = useState('');

  const [city, setCity] = useState('');

  const [district, setDistrict] =
    useState('');

  const [taluka, setTaluka] =
    useState('');


  // Modal States
  const [genderModalVisible,
    setGenderModalVisible] =
    useState(false);

  const [programModalVisible,
    setProgramModalVisible] =
    useState(false);

  const [statusModalVisible,
    setStatusModalVisible] =
    useState(false);

  const [shiftModalVisible,
    setShiftModalVisible] =
    useState(false);

  const [channelModalVisible,
    setChannelModalVisible] =
    useState(false);

  const [casteModalVisible,
    setCasteModalVisible] =
    useState(false);

  const [stateModalVisible,
    setStateModalVisible] =
    useState(false);

  const [cityModalVisible,
    setCityModalVisible] =
    useState(false);

  const [districtModalVisible,
    setDistrictModalVisible] =
    useState(false);

  const [talukaModalVisible,
    setTalukaModalVisible] =
    useState(false);

  return (
    <View style={styles.container}>

      <LeadTextField
        label="Student Name *"
        value={lead?.name}
      />

      <LeadTextField
        label="Student Mobile *"
        value={lead?.phone}
      />

      <LeadTextField
        label="Parent Mobile"
        placeholder="Enter parent mobile"
      />

      <LeadDropdown
        label="Gender *"
        value={gender}
        onPress={() =>
          setGenderModalVisible(true)
        }
      />

      <LeadTextField
        label="Email"
        value={lead?.email}
      />

      <LeadDropdown
        label="Caste *"
        value={caste}
        onPress={() =>
          setCasteModalVisible(true)
        }
      />

      <LeadDropdown
        label="State *"
        value={state}
        onPress={() =>
          setStateModalVisible(true)
        }
      />

      <LeadDropdown
        label="City *"
        value={city}
        onPress={() =>
          setCityModalVisible(true)
        }
      />

      <LeadDropdown
        label="District *"
        value={district}
        onPress={() =>
          setDistrictModalVisible(true)
        }
      />

      <LeadDropdown
        label="Taluka *"
        value={taluka}
        onPress={() =>
          setTalukaModalVisible(true)
        }
      />

      <LeadDropdown
        label="Preferred Course *"
      />

      <LeadDropdown
        label="Program *"
        value={program}
        onPress={() =>
          setProgramModalVisible(true)
        }
      />

      <LeadDropdown
        label="Shift *"
        value={shift}
        onPress={() =>
          setShiftModalVisible(true)
        }
      />

      <LeadDropdown
        label="Channel *"
        value={channel}
        onPress={() =>
          setChannelModalVisible(true)
        }
      />

      <LeadDropdown
        label="Unique Source *"
      />

      <LeadDropdown
        label="Status *"
        value={status}
        onPress={() =>
          setStatusModalVisible(true)
        }
      />

      <LeadDropdown
        label="Sub Status *"
      />

      <LeadDropdown
        label="Lead Owner *"
      />

      <LeadDropdown
        label="Next Action Date *"
      />

      <LeadDropdown
        label="Time *"
      />

      <LeadTextField
        label="Additional Information"
        placeholder="Enter additional information"
        multiline
      />

      {/* Selection Modals */}

      <SelectionModal
        visible={genderModalVisible}
        title="Select Gender"
        options={genderOptions}
        onClose={() =>
          setGenderModalVisible(false)
        }
        onSelect={setGender}
      />

      <SelectionModal
        visible={casteModalVisible}
        title="Select Caste"
        options={casteOptions}
        onClose={() =>
          setCasteModalVisible(false)
        }
        onSelect={setCaste}
      />

      <SelectionModal
        visible={stateModalVisible}
        title="Select State"
        options={stateOptions}
        onClose={() =>
          setStateModalVisible(false)
        }
        onSelect={setState}
      />

      <SelectionModal
        visible={cityModalVisible}
        title="Select City"
        options={cityOptions}
        onClose={() =>
          setCityModalVisible(false)
        }
        onSelect={setCity}
      />

      <SelectionModal
        visible={districtModalVisible}
        title="Select District"
        options={districtOptions}
        onClose={() =>
          setDistrictModalVisible(false)
        }
        onSelect={setDistrict}
      />

      <SelectionModal
        visible={talukaModalVisible}
        title="Select Taluka"
        options={talukaOptions}
        onClose={() =>
          setTalukaModalVisible(false)
        }
        onSelect={setTaluka}
      />

      <SelectionModal
        visible={programModalVisible}
        title="Select Program"
        options={programOptions}
        onClose={() =>
          setProgramModalVisible(false)
        }
        onSelect={setProgram}
      />

      <SelectionModal
        visible={shiftModalVisible}
        title="Select Shift"
        options={shiftOptions}
        onClose={() =>
          setShiftModalVisible(false)
        }
        onSelect={setShift}
      />

      <SelectionModal
        visible={channelModalVisible}
        title="Select Channel"
        options={channelOptions}
        onClose={() =>
          setChannelModalVisible(false)
        }
        onSelect={setChannel}
      />

      <SelectionModal
        visible={statusModalVisible}
        title="Select Status"
        options={statusOptions}
        onClose={() =>
          setStatusModalVisible(false)
        }
        onSelect={setStatus}
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
  },
});