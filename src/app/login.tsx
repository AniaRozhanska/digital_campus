
import { useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  useColorScheme,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';

import { router } from 'expo-router';

import AppButton from '../components/app-button';
import AppInput from '../components/app-input';

type LoginErrors = {
  email?: string;
  password?: string;
};

export default function LoginScreen() {
  const isDark = useColorScheme() === 'dark';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<LoginErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const textColor = isDark ? '#FFFFFF' : '#252047';
  const secondaryColor = isDark ? '#D5D3EF' : '#686184';

  async function handleLogin() {
    if (submitting) return;
    const newErrors: LoginErrors = {};
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(email.trim())) newErrors.email = 'Введи правильну електронну адресу';
    if (!password) newErrors.password = 'Введи пароль';
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(), password,
      });
      if (error) {
        Alert.alert('Не вдалося увійти',
          error.message === 'Invalid login credentials'
            ? 'Неправильна пошта або пароль. Перевір дані.'
            : error.message === 'Email not confirmed'
              ? 'Підтверди електронну пошту за посиланням у листі.'
              : error.message);
        return;
      }
      router.replace('/(tabs)');
    } catch {
      Alert.alert('Помилка мережі', 'Не вдалося зв’язатися із сервером.');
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
        <View style={styles.logo}>
          <Text style={styles.logoText}>DC</Text>
        </View>

        <Text style={[styles.title, { color: textColor }]}>
          З поверненням!
        </Text>

        <Text
          style={[
            styles.subtitle,
            { color: secondaryColor },
          ]}
        >
          Увійди до свого Digital Campus
        </Text>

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
          placeholder="Введи пароль"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            setErrors((prev) => ({
              ...prev,
              password: undefined,
            }));
          }}
          secureTextEntry
          error={errors.password}
        />

        <AppButton
          title="Увійти"
          onPress={() => { void handleLogin(); }}
        loading={submitting}
        disabled={submitting}
          style={{ marginTop: 14 }}
        />

        <View style={styles.footer}>
          <Text style={{ color: secondaryColor }}>
            Ще немає акаунта?{' '}
          </Text>

          <Pressable
            onPress={() => router.replace('/register')}
          >
            <Text style={styles.link}>
              Зареєструватися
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

  logo: {
    width: 76,
    height: 76,
    borderRadius: 22,
    backgroundColor: '#7659ED',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },

  logoText: {
    color: '#FFFFFF',
    fontSize: 27,
    fontWeight: '800',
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
    marginBottom: 38,
  },

  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 28,
  },

  link: {
    color: '#8265F5',
    fontWeight: '700',
  },
});
