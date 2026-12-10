
import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  useColorScheme,
  KeyboardTypeOptions,
} from 'react-native';

type AppInputProps = {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  error?: string;
  secureTextEntry?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
};

export default function AppInput({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  secureTextEntry = false,
  keyboardType = 'default',
  autoCapitalize = 'none',
}: AppInputProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === 'dark';

  const [isFocused, setIsFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);

  const backgroundColor = isDark ? '#252842' : '#FFFFFF';
  const textColor = isDark ? '#FFFFFF' : '#252047';
  const labelColor = isDark ? '#D5D3EF' : '#686184';

  const borderColor = error
    ? '#EF4444'
    : isFocused
      ? '#8265F5'
      : isDark
        ? '#45405E'
        : '#DDD5F4';

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: labelColor }]}>
        {label}
      </Text>

      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor,
            borderColor,
          },
        ]}
      >
        <TextInput
          style={[styles.input, { color: textColor }]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={
            isDark ? '#9993B5' : '#9A93AC'
          }
          secureTextEntry={
            secureTextEntry && !passwordVisible
          }
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        />

        {secureTextEntry && (
          <Pressable
            onPress={() =>
              setPasswordVisible(!passwordVisible)
            }
            style={styles.eyeButton}
            accessibilityRole="button"
            accessibilityLabel={
              passwordVisible
                ? 'Приховати пароль'
                : 'Показати пароль'
            }
          >
            <Text style={styles.eyeIcon}>
              {passwordVisible ? '🙈' : '👁️'}
            </Text>
          </Pressable>
        )}
      </View>

      {!!error && (
        <Text style={styles.error}>{error}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginBottom: 18,
  },

  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },

  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
  },

  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: 14,
  },

  eyeButton: {
    padding: 8,
  },

  eyeIcon: {
    fontSize: 20,
  },

  error: {
    color: '#EF4444',
    fontSize: 12,
    marginTop: 6,
  },
});
