
import { router } from 'expo-router';
import { useState } from 'react';
import { supabase } from '../lib/supabase';

import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';

import AppButton from '../components/app-button';
import AppInput from '../components/app-input';

type FormErrors = {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
};

export default function RegisterScreen() {
  const isDark = useColorScheme() === 'dark';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  function validateForm(): boolean {
    const newErrors: FormErrors = {};

    if (name.trim().length < 2) {
      newErrors.name = "Введи ім'я (мінімум 2 символи)";
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
      newErrors.email = 'Введи правильну електронну адресу';
    }

    if (password.length < 8) {
      newErrors.password = 'Пароль має містити мінімум 8 символів';
    }

    if (confirmPassword !== password) {
      newErrors.confirmPassword = 'Паролі не збігаються';
    } else if (!confirmPassword) {
      newErrors.confirmPassword = 'Підтверди пароль';
    }

    setErrors(newErrors);

    return Object.keys(newErrors).length === 0;
  }

  async function handleRegister() {
    if (submitting || !validateForm()) return;
    setSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: { data: { full_name: name.trim() } },
      });
      if (error) {
        Alert.alert('Помилка реєстрації', error.message);
        return;
      }
      if (data.session) {
        router.replace('/(tabs)');
      } else {
        Alert.alert(
          'Перевір електронну пошту',
          'Якщо для цієї адреси можлива реєстрація, на неї надійде лист із підтвердженням. Після підтвердження увійди в акаунт.',
          [{ text: 'До входу', onPress: () => router.replace('/login') }]
        );
      }
    } catch {
      Alert.alert('Помилка мережі', 'Не вдалося зв’язатися із сервером. Перевір інтернет.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{
        flex: 1,
        backgroundColor: isDark ? '#101827' : '#F5F7FC',
      }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text
          style={[
            styles.title,
            { color: isDark ? '#FFFFFF' : '#252047' },
          ]}
        >
          Створи акаунт
        </Text>

        <Text
          style={[
            styles.subtitle,
            { color: isDark ? '#D5D3EF' : '#686184' },
          ]}
        >
          Приєднуйся до Digital Campus
        </Text>

        <AppInput
          label="Твоє ім'я"
          placeholder="Введи своє ім'я"
          value={name}
          onChangeText={(text) => {
            setName(text);
            setErrors((prev) => ({
              ...prev,
              name: undefined,
            }));
          }}
          autoCapitalize="words"
          error={errors.name}
        />

        <AppInput
          label="Електронна пошта"
          placeholder="example@gmail.com"
          value={email}
          onChangeText={(text) => {
            setEmail(text);
            setErrors((prev) => ({
              ...prev,
              email: undefined,
            }));
          }}
          keyboardType="email-address"
          error={errors.email}
        />

        <AppInput
          label="Пароль"
          placeholder="Придумай пароль"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setErrors((prev) => ({
              ...prev,
              password: undefined,
              confirmPassword: undefined,
            }));
          }}
          secureTextEntry
          error={errors.password}
        />

        <AppInput
          label="Підтвердження пароля"
          placeholder="Повтори пароль"
          value={confirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
            setErrors((prev) => ({
              ...prev,
              confirmPassword: undefined,
            }));
          }}
          secureTextEntry
          error={errors.confirmPassword}
        />

        <AppButton
          title="Створити акаунт"
          onPress={() => { void handleRegister(); }}
        loading={submitting}
        disabled={submitting}
          style={{ marginTop: 12 }}
        />

        <View style={styles.footer}>
          <Text
            style={{
              color: isDark ? '#D5D3EF' : '#686184',
            }}
          >
            Уже маєш акаунт?{' '}
          </Text>

          <Pressable
            onPress={() => router.replace('/login')}
            accessibilityRole="button"
          >
            <Text style={styles.link}>
              Увійти
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 10,
  },

  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 36,
  },

  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 28,
  },

  link: {
    color: '#8265F5',
    fontWeight: '700',
  },
});
