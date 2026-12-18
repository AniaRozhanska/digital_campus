import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import { Unbounded_400Regular, Unbounded_600SemiBold, Unbounded_800ExtraBold } from '@expo-google-fonts/unbounded';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { C } from '../components/arcade/theme';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PressStart2P_400Regular,
    Unbounded_400Regular,
    Unbounded_600SemiBold,
    Unbounded_800ExtraBold,
  });

  // Поки вантажаться піксельні шрифти — темний екран (без «стрибка» шрифтів).
  if (!fontsLoaded && !fontError) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={C.yellow} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="register" />
        <Stack.Screen name="login" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="change-password" />
        <Stack.Screen name="reset-password" />
        <Stack.Screen name="home" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="friends" />
        <Stack.Screen name="heroes" />
        <Stack.Screen name="slot" />
        <Stack.Screen name="student/[id]" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="blocked" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="delete-account" />
        <Stack.Screen name="my-card" />
        <Stack.Screen name="scan" />
        <Stack.Screen name="quest" />
        <Stack.Screen name="events" />
        <Stack.Screen name="event-new" />
        <Stack.Screen name="auth-callback" />
        <Stack.Screen name="food" />
      </Stack>
    </>
  );
}
