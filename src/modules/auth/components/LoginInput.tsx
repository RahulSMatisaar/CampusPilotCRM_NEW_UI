import React, { useState } from 'react';
import { Controller } from 'react-hook-form';
import { TextInput, HelperText } from 'react-native-paper';
import { View } from 'react-native';

interface Props {
  control: any;
  name: string;
  label: string;
  secureTextEntry?: boolean;
}

export default function LoginInput({
  control,
  name,
  label,
  secureTextEntry = false,
}: Props) {
  const [hidePassword, setHidePassword] =
    useState(true);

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
            mode="outlined"
            label={label}
            outlineColor="#E5E7EB"
            activeOutlineColor="#596AF0"
            selectionColor="#596AF0"
            value={value}
            onChangeText={onChange}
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