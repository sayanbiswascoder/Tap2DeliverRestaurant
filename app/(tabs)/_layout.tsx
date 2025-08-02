import { Colors } from '@/constants/Colors';
import { useTheme } from '@/context/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { getMessaging, onMessage } from '@react-native-firebase/messaging';
import { BottomTabBarButtonProps } from '@react-navigation/bottom-tabs';
import { PlatformPressable } from '@react-navigation/elements';
import * as Haptics from 'expo-haptics';
import { Tabs, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

export default function TabLayout() {
  const { theme } = useTheme();
  const router = useRouter();
  const [hasNewMessage, setHasNewMessage] = useState(false);
  const [currentTab, setCurrentTab] = useState('index');

  useEffect(() => {
    const messaging = getMessaging();
    const unsubscribe = onMessage(messaging, async () => {
      if (currentTab !== 'index') {
        setHasNewMessage(true);
      }
    });

    return () => unsubscribe();
  }, [currentTab]);

  const handleTabPress = (tabName: string) => {
    setCurrentTab(tabName);
    router.push(tabName as any);
    if (tabName === '/') {
      setHasNewMessage(false);
    }
  };

  const CustomTabBarButton = (props: BottomTabBarButtonProps) => {
    return (
      <PlatformPressable
        {...props}
        onPressIn={(ev) => {
          if (Platform.OS === 'ios') {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          }
          props.onPressIn?.(ev);
        }}
        onPress={() => {
          const route = props.href || '/(tabs)';
          handleTabPress(route);
        }}
      />
    );
  };

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[theme].primary,
        headerShown: false,
        tabBarShowLabel: true,
        tabBarButton: (props) => <CustomTabBarButton {...props} />,
        tabBarStyle: Platform.select({
          ios: {
            position: 'absolute',
          },
          default: {},
        }),
      }}>
       
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <View>
              <Ionicons 
                size={28} 
                name={focused ? "home" : "home-outline"} 
                color={color} 
              />
              {hasNewMessage && !focused && (
                <View style={{
                  position: 'absolute',
                  top: -2,
                  right: -2,
                  width: 10,
                  height: 10,
                  borderRadius: 5,
                  backgroundColor: Colors[theme].primary,
                }} />
              )}
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="menu"
        options={{
          title: 'Menu',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              size={28} 
              name={ focused ? "book" : "book-outline" } 
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: 'Orders',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              size={28} 
              name={ focused ? "receipt" : "receipt-outline" } 
              color={color}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="business"
        options={{
          title: 'Business',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              size={28} 
              name={ focused ? "business" : "business-outline" } 
              color={color}
            />
          ),
        }}
      />
    </Tabs>
  );
}
