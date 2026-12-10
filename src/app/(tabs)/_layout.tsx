import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useColorScheme } from 'react-native';
import { useUnreadCount } from '../../hooks/use-unread-count';

export default function TabsLayout() {
  const isDark = useColorScheme() === 'dark';
  const unread = useUnreadCount();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#8265F5',
        tabBarInactiveTintColor: '#8B8BA7',
        tabBarStyle: {
          backgroundColor: isDark ? '#1D2A40' : '#FFFFFF',
          height: 85,
          paddingTop: 10,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Головна',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={String(color)} />
          ),
        }}
      />

      <Tabs.Screen
        name="map"
        options={{
          title: 'Мапа',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="map-outline" size={size} color={String(color)} />
          ),
        }}
      />

      <Tabs.Screen
        name="students"
        options={{
          title: 'Студенти',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="people-outline" size={size} color={String(color)} />
          ),
        }}
      />

      <Tabs.Screen
        name="chats"
        options={{
          title: 'Чати',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="chatbubbles-outline" size={size} color={String(color)} />
          ),
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: '#ED5571', color: '#FFFFFF' },
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Профіль',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}