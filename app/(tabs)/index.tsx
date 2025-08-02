/* eslint-disable react-hooks/exhaustive-deps */
import CustomText from '@/components/CustomText';
import { Colors } from '@/constants/Colors';
import { useCurrentRestaurant } from '@/context/CurrentRestaurantProvider';
import { useTheme } from '@/context/ThemeProvider';
import { fetchPendingOrders, PendingOrder } from '@/utils/fetchPendingOrders';
import { getMessaging, onMessage, setBackgroundMessageHandler } from '@react-native-firebase/messaging';
import axios from "axios";
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

export default function HomeScreen() {
  const { theme } = useTheme()
  const { restaurant } = useCurrentRestaurant()
  const messaging = getMessaging();
  const [orders, setOrders] = useState<PendingOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadOrders = async () => {
    if (restaurant?.uid) {
      try {
        const pendingOrders = await fetchPendingOrders(restaurant.uid);
        setOrders(pendingOrders);
      } catch (error) {
        console.error('Error loading orders:', error);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadOrders();
  };

  const acceptOrder = async(orderId: string) => {
    try {
      const response = await axios.post(`${Constants.expoConfig?.extra?.API_URI}/api/restaurant/acceptOrder`, {
        orderId,
        restaurantId: restaurant?.uid
      });

      if (response.status === 200) {
        setOrders(orders.filter(order => order.id !== orderId));
      }
    } catch (error) {
      console.error('Error accepting order:', error);
    }
  }

  const rejectOrder = async(orderId: string) => {
    try {
      const response = await axios.post(`${Constants.expoConfig?.extra?.API_URI}/api/restaurant/rejectOrder`, {
        orderId,
        restaurantId: restaurant?.uid
      });

      if (response.status === 200) {
        setOrders(orders.filter(order => order.id !== orderId));
      }
    } catch (error) {
      console.error('Error rejecting order:', error);
      Alert.alert('Error', 'Failed to reject order. Please try again.');
    }
  }

  useEffect(() => {
    loadOrders();

    // Subscribe to Firebase messages
    const unsubscribe = onMessage(messaging, async (remoteMessage) => {
      // Refresh orders when a new message arrives
      await loadOrders();
    });

    // Cleanup subscription
    return () => unsubscribe();
  }, [restaurant]);

  setBackgroundMessageHandler(messaging, async (message) => {
    return loadOrders();
  });

  // Rest of the component remains the same...
  const renderOrderItem = ({ item }: { item: PendingOrder }) => {
    return (
      <OrderCard 
        key={item.id}
        orderId={item.id}
        items={item.items}
        earnings={item.totalAmount}
      />
    );
  };

  const OrderCard = ({ 
    orderId, 
    items, 
    earnings 
  }: { 
    orderId: string; 
    items: PendingOrder['items']; 
    earnings: number;
  }) => {
    return (
      <View style={styles.card}>
        <View style={styles.orderDetailsContainer}>
          <CustomText style={styles.orderId}>{orderId}</CustomText>
          {items.map((item, index: number) => (
            <CustomText key={index} style={styles.item}>
              {item.name} x{item.quantity}
            </CustomText>
          ))}
          <CustomText style={styles.earnings}>Earning: ₹{earnings.toFixed(2)}</CustomText>
        </View>
        <View style={styles.buttonContainer}>
          <TouchableOpacity onPress={() => rejectOrder(orderId)} style={[styles.button, styles.rejectButton]}>
            <CustomText style={styles.buttonText}>Reject</CustomText>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => acceptOrder(orderId)} style={[styles.button, styles.acceptButton]}>
            <CustomText style={styles.buttonText}>Accept</CustomText>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
        <View style={[styles.container, { backgroundColor: Colors[theme].background }]}>
          <CustomText style={styles.headerText}>My Orders</CustomText>
          <ActivityIndicator size="large" color={Colors[theme].primary} />
        </View>
    );
  }

  return (
      <View style={[styles.container, { backgroundColor: Colors[theme].background }]}>
        <CustomText style={styles.headerText}>My Orders</CustomText>
        {orders.length === 0 ? (
          <ScrollView
            contentContainerStyle={styles.emptyContainer}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[Colors[theme].primary]}
              />
            }
          >
            <CustomText style={styles.emptyText}>No pending orders</CustomText>
          </ScrollView>
        ) : (
          <ScrollView
            contentContainerStyle={styles.listContainer}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[Colors[theme].primary]}
              />
            }
          >
            {orders.map((item) => renderOrderItem({ item }))}
          </ScrollView>
        )}
      </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  headerText: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 16,
    textAlign: 'center',
    marginTop: 20,
  },
  listContainer: {
    gap: 12,
  },
  card: {
    backgroundColor: '#fff',
    margin: 10,
    borderRadius: 12,
  },
  orderDetailsContainer: {
    padding: 12
  },
  orderId: {
    fontSize: 14,
    marginBottom: 5,
    color: 'gray'
  },
  item: {
    fontSize: 16,
    marginVertical: 2,
  },
  earnings: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 10,
  },
  buttonContainer: {
    flexDirection: 'row',
  },
  button: {
    flex: 1,
    padding: 10,
    alignItems: 'center',
  },
  rejectButton: {
    backgroundColor: '#ff0000',
    borderBottomLeftRadius: 12,
  },
  acceptButton: {
    backgroundColor: '#00ff00',
    borderBottomRightRadius: 12,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
});
