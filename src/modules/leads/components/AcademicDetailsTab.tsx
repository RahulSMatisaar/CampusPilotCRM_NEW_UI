import React from 'react';
import {
  View,
  StyleSheet,
} from 'react-native';

import LeadTextField from './LeadTextField';
import LeadDropdown from './LeadDropdown';

export default function AcademicDetailsTab() {
  return (
    <View style={styles.container}>
      
      <LeadTextField
        label="10th Percentage"
        placeholder="Enter 10th percentage"
      />

      <LeadTextField
        label="HSC Percentage"
        placeholder="Enter HSC percentage"
      />

      <LeadTextField
        label="Diploma Percentage"
        placeholder="Enter diploma percentage"
      />

      <LeadTextField
        label="Graduation Percentage"
        placeholder="Enter graduation percentage"
      />

      <LeadTextField
        label="HSC PCM Total"
        placeholder="Enter PCM total"
      />

      <LeadTextField
        label="HSC PMS Total"
        placeholder="Enter PMS total"
      />

      <LeadTextField
        label="JEE Total Score"
        placeholder="Enter JEE score"
      />

      <LeadTextField
        label="CET PCM Total Marks"
        placeholder="Enter CET marks"
      />

      <LeadDropdown
        label="Diploma Stream"
      />

      <LeadDropdown
        label="Entrance Exam"
      />

      <LeadTextField
        label="Entrance Exam Percentile"
        placeholder="Enter percentile"
      />

      <LeadTextField
        label="Last School/College Attended"
        placeholder="Enter school/college name"
      />

      <LeadTextField
        label="Comment"
        placeholder="Enter comment"
        multiline
      />

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
  },
});