import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PixelIcon, type IconName } from '../../components/arcade/pixel';
import { C, F } from '../../components/arcade/theme';
import { useUnreadCount } from '../../hooks/use-unread-count';

function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  return (
    <View style={{ alignItems: 'center', gap: 4 }}>
      {/* Над активною вкладкою — жовтий «піксель». */}
      <View style={{ width: 5, height: 5, backgroundColor: focused ? C.yellow : 'transparent' }} />
      <PixelIcon name={name} color={focused ? C.yellow : C.dim} size={22} />
    </View>
  );
}

export default function TabsLayout() {
  const unread = useUnreadCount();
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: C.bg },
        tabBarActiveTintColor: C.yellow,
        tabBarInactiveTintColor: C.dim,
        tabBarLabelStyle: { fontFamily: F.bodyBold, fontSize: 9, lineHeight: 13, marginTop: 4 },
        tabBarStyle: {
          backgroundColor: C.bg,
          borderTopWidth: 3,
          borderTopColor: C.blue,
          height: 78 + insets.bottom,
          paddingTop: 8,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Головна', tabBarIcon: ({ focused }) => <TabIcon name="home" focused={focused} /> }}
      />
      <Tabs.Screen
        name="map"
        options={{ title: 'Мапа', tabBarIcon: ({ focused }) => <TabIcon name="pin" focused={focused} /> }}
      />
      <Tabs.Screen
        name="students"
        options={{ title: 'Студенти', tabBarIcon: ({ focused }) => <TabIcon name="students" focused={focused} /> }}
      />
      <Tabs.Screen
        name="chats"
        options={{
          title: 'Чати',
          tabBarIcon: ({ focused }) => <TabIcon name="chat" focused={focused} />,
          tabBarBadge: unread > 0 ? (unread > 99 ? '99+' : unread) : undefined,
          tabBarBadgeStyle: { backgroundColor: C.pink, color: C.black, fontFamily: F.bodyBold, fontSize: 10, borderRadius: 2 },
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Профіль', tabBarIcon: ({ focused }) => <TabIcon name="person" focused={focused} /> }}
      />
    </Tabs>
  );
}
