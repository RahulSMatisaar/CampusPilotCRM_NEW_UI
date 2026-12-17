import React, { useState } from 'react';
import { Controller } from 'react-hook-form';
import { TextInput, HelperText } from 'react-native-paper';
import {
  Platform,
  View,
  type TextInput as RNTextInput,
  type TextInputProps,
} from 'react-native';

interface Props {
  control: any;
  name: string;
  label: string;
  secureTextEntry?: boolean;
  inputRef?: React.Ref<RNTextInput>;
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
  blurOnSubmit?: boolean;
  textContentType?: TextInputProps['textContentType'];
  autoComplete?: TextInputProps['autoComplete'];
}

/**
 * Live-clean an email as the user types:
 *  - Strip uppercase letters
 *  - Strip all whitespace
 *  - Strip illegal URL/path punctuation (/, \, ?, #, etc.)
 *  - Collapse duplicate dots
 *  - Disallow a second dot AFTER the TLD was typed
 *    (e.g. "john@gmail.com." → "john@gmail.com")
 *
 * Final structural rules (bad TLD like ".xyz", letters after ".com",
 * etc.) still run in validateEmail() on submit.
 */
const cleanEmailTyping = (raw: string): string => {
  let out = raw
    .replace(/[A-Z]/g, '')      // no capitals
    .replace(/\s/g, '')         // no spaces
    .replace(/[\\/?#,;:]/g, ''); // no path/URL noise

  // Collapse consecutive dots anywhere
  out = out.replace(/\.{2,}/g, '.');

  // Disallow a second dot AFTER the TLD has been typed.
  // A "." followed by 2+ letters, then another ".", is the only
  // case we can safely kill live without breaking intermediate states.
  // e.g. john@gmail.com.anything → john@gmail.com
  out = out.replace(/(\.[a-z]{2,})\..*$/i, '$1');

  return out;
};

export default function LoginInput({
  control,
  name,
  label,
  secureTextEntry = false,
  inputRef,
  returnKeyType,
  onSubmitEditing,
  blurOnSubmit,
  textContentType,
  autoComplete,
}: Props) {
  const [hidePassword, setHidePassword] =
    useState(true);

  const isEmailField = name === 'email';
  const isIos = Platform.OS === 'ios';
  const disableIosTextAssist = isIos && (isEmailField || secureTextEntry);

  return (
    <Controller
      control={control}
      name={name}
      render={({
        field: { onChange, value },
        fieldState: { error },
      }) => (
        <View style={{ marginBottom: 16 }}>
          <TextInput
            ref={isIos ? (inputRef as any) : undefined}
            mode="outlined"
            label={label}
            outlineColor="#E5E7EB"
            activeOutlineColor="#596AF0"
            selectionColor="#596AF0"
            value={value}
            onChangeText={(text) => {
              const cleaned = isEmailField
                ? cleanEmailTyping(text)
                : text;
              onChange(cleaned);
            }}
            autoCapitalize={
              disableIosTextAssist
                ? 'none'
                : isEmailField
                  ? 'none'
                  : 'sentences'
            }
            autoCorrect={
              disableIosTextAssist
                ? false
                : isEmailField
                  ? false
                  : undefined
            }
            spellCheck={disableIosTextAssist ? false : undefined}
            keyboardType={isEmailField ? 'email-address' : 'default'}
            textContentType={isIos ? textContentType : undefined}
            autoComplete={isIos ? autoComplete : undefined}
            returnKeyType={isIos ? returnKeyType : undefined}
            onSubmitEditing={isIos ? onSubmitEditing : undefined}
            blurOnSubmit={isIos ? blurOnSubmit : undefined}
            secureTextEntry={
              secureTextEntry && hidePassword
            }
            right={
              secureTextEntry ? (
                <TextInput.Icon
                  icon={
                    hidePassword
                      ? 'eye-off'
                      : 'eye'
                  }
                  onPress={() =>
                    setHidePassword(
                      !hidePassword,
                    )
                  }
                />
              ) : undefined
            }
          />

          {error && (
            <HelperText type="error">
              {error.message}
            </HelperText>
          )}
        </View>
      )}
    />
  );
}