import React, {
  useEffect,
  useRef,
} from 'react';

import {
  View,
  TextInput,
  StyleSheet,
  Platform,
} from 'react-native';

interface OTPInputProps {
  value: string;

  onChange: (
    value: string,
  ) => void;

  length?: number;
}

export default function OTPInput({
  value,
  onChange,
  length = 6,
}: OTPInputProps) {
  const inputs = useRef<
    Array<TextInput | null>
  >([]);

  useEffect(() => {
    if (
      value.length < length
    ) {
      inputs.current[
        value.length
      ]?.focus();
    }
  }, [value, length]);

  const handleChange = (
    text: string,
    index: number,
  ) => {
    if (text.length > 1) {
      const pasted = text
        .replace(/\D/g, '')
        .slice(0, length);

      onChange(pasted);

      return;
    }

    const digits = value
      .split('')
      .concat(
        Array(length).fill(''),
      )
      .slice(0, length);

    digits[index] = text;

    onChange(
      digits.join('').trimEnd(),
    );

    if (
      text &&
      index < length - 1
    ) {
      inputs.current[
        index + 1
      ]?.focus();
    }
  };

  const handleKeyPress = (
    key: string,
    index: number,
  ) => {
    if (
      key === 'Backspace' &&
      !value[index] &&
      index > 0
    ) {
      inputs.current[
        index - 1
      ]?.focus();
    }
  };

  return (
    <View style={styles.container}>
      {Array.from({
        length,
      }).map((_, index) => (
        <TextInput
          key={index}
          ref={ref => {
            inputs.current[index] =
              ref;
          }}
          style={styles.input}
          value={
            value[index] ?? ''
          }
          maxLength={index === 0 ? length : 1}
          keyboardType="number-pad"
          textContentType={Platform.OS === 'ios' ? 'oneTimeCode' : undefined}
          autoComplete={Platform.OS === 'ios' ? 'one-time-code' : undefined}
          returnKeyType={Platform.OS === 'ios' ? 'done' : undefined}
          textAlign="center"
          onChangeText={text =>
            handleChange(
              text,
              index,
            )
          }
          onKeyPress={({
            nativeEvent,
          }) =>
            handleKeyPress(
              nativeEvent.key,
              index,
            )
          }
        />
      ))}
    </View>
  );
}

const styles =
  StyleSheet.create({
    container: {
      flexDirection: 'row',
      justifyContent:
        'space-between',
      marginVertical: 28,
    },

    input: {
      width: 48,
      height: 56,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: '#D1D5DB',
      fontSize: 22,
      fontWeight: '700',
      color: '#111827',
      backgroundColor:
        '#FFFFFF',
    },
  });