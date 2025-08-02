import CustomText from '@/components/CustomText';
import { Colors } from '@/constants/Colors';
import { useCurrentRestaurant } from '@/context/CurrentRestaurantProvider';
import { useTheme } from '@/context/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import { collection, doc, getDoc, getDocs, getFirestore, orderBy, query, where } from '@react-native-firebase/firestore';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

interface Order {
  id: string;
  items: {
    name: string;
    qty: number;
    price: number;
  }[];
  itemTotal: number;
  status: 'ACCEPTED' | 'ASSIGNED' | 'DELIVERED' | 'CANCELLED';
  createdAt: any;
}

const Orders = () => {
  const { theme } = useTheme();
  const { restaurant } = useCurrentRestaurant();
  const db = getFirestore()
  const [activeTab, setActiveTab] = useState<'active' | 'previous'>('active');
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchOrders = async () => {
    if (!restaurant?.uid) return;

    try {
      const ordersRef = collection(db, 'orders');
      const statusFilter = activeTab === 'active' ? ['ACCEPTED', 'ASSIGNED'] : ['DELIVERED', 'CANCELLED'];
      
      const q = query(
        ordersRef,
        where('restaurantId', '==', restaurant.uid),
        where('status', 'in', statusFilter),
        orderBy('createdAt', 'desc')
      );
      
      const querySnapshot = await getDocs(q);
      const ordersData = await Promise.all(
        querySnapshot.docs.map(async (docSnapshot) => {
          const orderData = docSnapshot.data();
          
          // Fetch dish details for each item in the order
          const itemsWithDetails = await Promise.all(
            orderData.items.map(async (item: any) => {
              try {
                const dishDocRef = doc(db, 'dishes', item.id);
                const dishDocSnapshot = await getDoc(dishDocRef);
                
                if (dishDocSnapshot.exists()) {
                  const dishData = dishDocSnapshot.data();
                  return {
                    ...item,
                    name: dishData?.name || item.id,
                    price: dishData?.price || item.price
                  };
                }
                return item;
              } catch (error) {
                console.error('Error fetching dish details:', error);
                return item;
              }
            })
          );
          
          return {
            id: docSnapshot.id,
            ...orderData,
            items: itemsWithDetails
          };
        })
      ) as Order[];
      
      setOrders(ordersData);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, [restaurant?.uid, activeTab]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrders();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return '#4CAF50';
      case 'ASSIGNED': return '#FF9800';
      case 'DELIVERED': return '#2196F3';
      case 'CANCELLED': return '#F44336';
      default: return '#757575';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ACCEPTED': return 'time';
      case 'ASSIGNED': return 'restaurant';
      case 'DELIVERED': return 'checkmark-circle';
      case 'CANCELLED': return 'close-circle';
      default: return 'help-circle';
    }
  };

  const OrderCard = ({ order }: { order: Order }) => (
    <View style={[styles.orderCard, { backgroundColor: Colors[theme].secondary }]}>
      <View style={styles.orderHeader}>
        <View style={styles.orderInfo}>
          <CustomText style={[styles.orderNumber, { color: Colors[theme].text }]}>
            {order.id}
          </CustomText>
        </View>
        <View style={styles.statusContainer}>
          <Ionicons 
            name={getStatusIcon(order.status) as any} 
            size={20} 
            color={getStatusColor(order.status)} 
          />
          <CustomText style={[styles.status, { color: getStatusColor(order.status) }]}>
            {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
          </CustomText>
        </View>
      </View>
      
      <View style={styles.itemsContainer}>
        {order.items?.map((item, index) => (
          <View key={index} style={styles.itemRow}>
            <CustomText style={[styles.itemName, { color: Colors[theme].text }]}>
              {item.name}
            </CustomText>
            <View style={styles.itemDetails}>
              <CustomText style={[styles.itemQuantity, { color: Colors[theme].text2 }]}>
                x{item.qty}
              </CustomText>
              <CustomText style={[styles.itemPrice, { color: Colors[theme].text }]}>
                ₹{item.price}
              </CustomText>
            </View>
          </View>
        ))}
      </View>
      
      <View style={styles.orderFooter}>
        <CustomText style={[styles.totalAmount, { color: Colors[theme].primary }]}>
          Total: ₹{order.itemTotal?.toFixed(2) || '0.00'}
        </CustomText>
        <CustomText style={[styles.orderDate, { color: Colors[theme].secondary }]}>
          {order.createdAt?.toDate?.()?.toLocaleDateString() || 'Today'}
        </CustomText>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: Colors[theme].background }]}>
        <View style={styles.header}>
          <CustomText style={[styles.headerTitle, { color: Colors[theme].text }]}>Orders</CustomText>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors[theme].primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: Colors[theme].background }]}>
      <View style={styles.header}>
        <CustomText style={[styles.headerTitle, { color: Colors[theme].text }]}>Orders</CustomText>
      </View>
      
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'active' && { backgroundColor: Colors[theme].primary }
          ]}
          onPress={() => setActiveTab('active')}
        >
          <CustomText style={[
            styles.tabText,
            { color: activeTab === 'active' ? 'white' : Colors[theme].text }
          ]}>
            Active
          </CustomText>
        </TouchableOpacity>
        
        <TouchableOpacity
          style={[
            styles.tab,
            activeTab === 'previous' && { backgroundColor: Colors[theme].primary }
          ]}
          onPress={() => setActiveTab('previous')}
        >
          <CustomText style={[
            styles.tabText,
            { color: activeTab === 'previous' ? 'white' : Colors[theme].text }
          ]}>
            Previous
          </CustomText>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[Colors[theme].primary]}
          />
        }
      >
        {orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons 
              name="receipt-outline" 
              size={64} 
              color={Colors[theme].text} 
            />
            <CustomText style={[styles.emptyText, { color: Colors[theme].text }]}>
              No {activeTab} orders found
            </CustomText>
          </View>
        ) : (
          <View style={styles.ordersContainer}>
            {orders.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

export default Orders;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 20,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginHorizontal: 5,
    borderRadius: 25,
    alignItems: 'center',
    backgroundColor: 'white'
  },
  tabText: {
    fontSize: 16,
    fontWeight: '600',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    marginTop: 16,
  },
  ordersContainer: {
    padding: 20,
  },
  orderCard: {
    marginBottom: 16,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  orderInfo: {
    flex: 1,
  },
  orderNumber: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  customerName: {
    fontSize: 14,
    opacity: 0.8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  status: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  itemsContainer: {
    marginBottom: 12,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  itemName: {
    fontSize: 16,
    flex: 1,
  },
  itemDetails: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemQuantity: {
    fontSize: 14,
    marginRight: 8,
  },
  itemPrice: {
    fontSize: 16,
    fontWeight: '600',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.1)',
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  orderDate: {
    fontSize: 14,
    opacity: 0.7,
  },
});
