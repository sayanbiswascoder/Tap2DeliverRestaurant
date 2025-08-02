/* eslint-disable react-hooks/exhaustive-deps */
import CustomText from '@/components/CustomText';
import { Colors } from '@/constants/Colors';
import { useCurrentRestaurant } from '@/context/CurrentRestaurantProvider';
import { useTheme } from '@/context/ThemeProvider';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { Timestamp, collection, doc, getDoc, getDocs, getFirestore, query, where } from '@react-native-firebase/firestore';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, Image, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';


const { width } = Dimensions.get('window');

const Business = () => {
  const { theme } = useTheme();
  const { restaurant } = useCurrentRestaurant();
  const db = getFirestore()
  const [restaurantDetails, setRestaurantDetails] = useState<any>(null);
  const [earningDetails, setEarningDetails] = useState<any>(null)
  const [totalOrders, setTotalOrders] = useState(0)
  const [todayOrders, setTodayOrders] = useState(0)
  const [todayEarnings, setTodayEarnings] = useState(0)
  const [loading, setLoading] = useState(true);

  const fetchTotalOrders = async () => {
    if (restaurant?.uid) {
      try {
        const ordersRef = collection(db, 'orders');
        const q = query(ordersRef, where('restaurantId', '==', restaurant.uid));
        const querySnapshot = await getDocs(q);
        setTotalOrders(querySnapshot.size);

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayTimestamp = Timestamp.fromDate(today);
        
        const todayQuery = query(
          ordersRef, 
          where('restaurantId', '==', restaurant.uid),
          where('status', '==', 'DELIVERED'),
          where('createdAt', '>=', todayTimestamp)
        );
        const todaySnapshot = await getDocs(todayQuery);
        const todayOrders = todaySnapshot.docs;

        const todayOrdersCount = todayOrders.length;
        const todayEarnings = todayOrders.reduce((total, doc) => {
          const orderData = doc.data();
          return total + (orderData.itemTotal || 0);
        }, 0);

        setTotalOrders(querySnapshot.size);
        setTodayOrders(todayOrdersCount);
        setTodayEarnings(todayEarnings);
      } catch (error) {
        console.error('Error fetching total orders:', error);
      }
    }
  };

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      await fetchTotalOrders();
      setLoading(false);
    };
    
    if (restaurant?.uid) {
      fetchData();
    }
  }, [restaurant?.uid]);


  useEffect(() => {
    const fetchRestaurantDetails = async () => {
      if (restaurant?.uid) {
        try {
          // Fetch restaurant details
          const docRef = doc(db, 'restaurants', restaurant.uid);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists()) {
            setRestaurantDetails(docSnap.data());
          }

          // Fetch earning and payout details from 'earning' collection
          const earningRef = doc(db, 'earnings', restaurant.uid);
          const earningSnap = await getDoc(earningRef);

          if (earningSnap.exists()) {
            const earningData = earningSnap.data();
            setEarningDetails(earningData); // Make sure setEarningDetails is defined in your state
          }
        } catch (error) {
          console.error('Error fetching restaurant details:', error);
        } finally {
          setLoading(false);
        }
      }
    };

    fetchRestaurantDetails();
  }, [restaurant?.uid]);

  const StatCard = ({ title, value, subtitle, icon, color }: any) => (
    <View style={[styles.statCard, { backgroundColor: Colors[theme].secondary }]}>
      <View style={styles.statHeader}>
        <Ionicons name={icon} size={24} color={color} />
        <CustomText style={[styles.statTitle, { color: Colors[theme].text }]}>{title}</CustomText>
      </View>
      <CustomText style={[styles.statValue, { color: Colors[theme].text }]}>{value}</CustomText>
      {subtitle && <CustomText style={[styles.statSubtitle, { color: Colors[theme].secondary }]}>{subtitle}</CustomText>}
    </View>
  );

  const MenuItem = ({ title, subtitle, icon, onPress }: any) => (
    <TouchableOpacity 
      style={[styles.menuItem, { backgroundColor: Colors[theme].secondary }]} 
      onPress={onPress}
    >
      <View style={styles.menuItemContent}>
        <Ionicons name={icon} size={24} color={Colors[theme].primary} />
        <View style={styles.menuText}>
          <CustomText style={[styles.menuTitle, { color: Colors[theme].text }]}>{title}</CustomText>
          <CustomText style={[styles.menuSubtitle, { color: Colors[theme].text2 }]}>{subtitle}</CustomText>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={20} color={Colors[theme].text2} />
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: Colors[theme].background }]}>
        <ActivityIndicator size="large" color={Colors[theme].primary} />
        <CustomText style={[styles.loadingText, { color: Colors[theme].text }]}>Loading restaurant data...</CustomText>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: Colors[theme].background }]}>
      {/* Restaurant Header */}
      <View style={[styles.header, { backgroundColor: Colors[theme].primary }]}>
        <View style={styles.restaurantInfo}>
          <View style={styles.restaurantAvatar}>
            {restaurantDetails?.image ? (
              <Image 
                source={{ uri: restaurantDetails.image }} 
                style={styles.profileImage}
              />
            ) : (
              <Ionicons name="restaurant" size={64} color="white" />
            )}
          </View>
          <View style={styles.restaurantDetails}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <CustomText style={styles.restaurantName}>{restaurantDetails?.name || 'Restaurant Name'}</CustomText>

              <FontAwesome name='circle' size={12} color="white" />
              <CustomText style={styles.restaurantName}>{(restaurantDetails?.rating / restaurantDetails?.ratingSize) || 0}</CustomText>
              <FontAwesome name='star' size={20} color="red" />
            </View>
            <CustomText style={styles.restaurantAddress}>{restaurantDetails?.address?.address || 'Restaurant Address'}</CustomText>
          </View>
        </View>
      </View>

      {/* Stats Grid */}
      <View style={styles.statsContainer}>
        <View style={styles.statsRow}>
          <StatCard
            title="Total Earnings"
            value={`₹${earningDetails?.earnings.toLocaleString()}`}
            subtitle="All time"
            icon="cash"
            color="#4CAF50"
          />
          <StatCard
            title="Total Orders"
            value={totalOrders}
            subtitle="All time"
            icon="receipt"
            color="#2196F3"
          />
        </View>
        <View style={styles.statsRow}>
          <StatCard
            title="Today's Earnings"
            value={`₹${todayEarnings.toFixed(2)}`}
            subtitle="Today"
            icon="trending-up"
            color="#FF9800"
          />
          <StatCard
            title="Today's Orders"
            value={todayOrders}
            subtitle="Today"
            icon="time"
            color="#9C27B0"
          />
        </View>
      </View>

      {/* Payout Status */}
      <View style={[styles.payoutCard, { backgroundColor: Colors[theme].secondary }]}>
        <View style={styles.payoutHeader}>
          <Ionicons name="card" size={24} color={Colors[theme].primary} />
          <CustomText style={[styles.payoutTitle, { color: Colors[theme].text }]}>Payout Status</CustomText>
        </View>
        <View style={styles.payoutInfo}>
          <CustomText style={[styles.payoutAmount, { color: Colors[theme].text }]}>
            Total Payout: <CustomText style={{ color: '#4CAF50', fontWeight: 'bold' }}>₹{earningDetails?.payout || 0}</CustomText>
          </CustomText>
          <CustomText style={[styles.payoutAmount, { color: Colors[theme].text }]}>
            Available for Payout: <CustomText style={{ color: '#2196F3', fontWeight: 'bold' }}>₹{earningDetails?.earnings - earningDetails?.payout || 0}</CustomText>
          </CustomText>
        </View>
      </View>

      {/* Menu Items */}
      <View style={styles.menuContainer}>
        <MenuItem
          title="Edit Profile"
          subtitle="Update restaurant information"
          icon="settings"
          onPress={() => router.push("/editProfile")}
        />
        <MenuItem
          title="Help & Support"
          subtitle="Get help and contact support"
          icon="help-circle"
          onPress={() => router.push("/helpSupport")}
        />
      </View>
    </ScrollView>
  );
};

export default Business;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    marginTop: 10,
  },
  header: {
    padding: 20,
    paddingTop: 40,
  },
  restaurantInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  restaurantAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
    overflow: 'hidden',
  },
  profileImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  restaurantDetails: {
    flex: 1,
  },
  restaurantName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 4,
  },
  restaurantAddress: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.8)',
  },
  statsContainer: {
    padding: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  statCard: {
    width: (width - 48) / 2,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  statTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statSubtitle: {
    fontSize: 11,
  },
  payoutCard: {
    margin: 16,
    padding: 16,
    borderRadius: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  payoutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  payoutTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  payoutInfo: {
    gap: 4,
  },
  payoutStatus: {
    fontSize: 14,
    fontWeight: '500',
  },
  payoutAmount: {
    fontSize: 14,
    fontWeight: '500',
  },
  payoutDate: {
    fontSize: 12,
  },
  menuContainer: {
    padding: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  menuItemContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  menuText: {
    marginLeft: 12,
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  menuSubtitle: {
    fontSize: 12,
  },
});