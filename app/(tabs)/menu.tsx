import AddDishModal from '@/components/AddDish';
import CustomText from '@/components/CustomText';
import { Colors } from '@/constants/Colors';
import { useCurrentRestaurant } from '@/context/CurrentRestaurantProvider';
import { useTheme } from '@/context/ThemeProvider';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { collection, deleteDoc, doc, getDocs, getFirestore, query, updateDoc, where } from '@react-native-firebase/firestore';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Switch, TouchableOpacity, View } from 'react-native';

interface Dish {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  available: boolean;
  veg: boolean;
  image: string;
  rating: number;
  ratingSize: number;
}

interface DishesByCategory {
  [key: string]: Dish[];
}

const MenuScreen = () => {
  const { theme } = useTheme()
  const { restaurant } = useCurrentRestaurant()
  const db = getFirestore()
  const [modalVisible, setModalVisible] = useState(false)
  const [dishes, setDishes] = useState<DishesByCategory>({});
  const [categories, setCategories] = useState<string[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchDishes = async () => {
    try {
      const dishesCollection = collection(db, 'dishes');
      const dishesQuery = query(dishesCollection, where('restaurantId', '==', restaurant?.uid));
      const dishesSnapshot = await getDocs(dishesQuery);
      const dishesList = dishesSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      // Group dishes by category
      const groupedByCategory = dishesList.reduce((acc: any, dish) => {
        const category = (dish as Dish).category || 'Uncategorized';
        if (!acc[category]) acc[category] = [];
        acc[category].push(dish as Dish);
        return acc;
      }, {});

      setDishes(groupedByCategory);
      setCategories(Object.keys(groupedByCategory));
    } catch (error) {
      console.error('Error fetching dishes:', error);
    }
  };

  const updateRestaurantPriceStats = async (newDishes: Dish[]) => {
    console.log(newDishes)
    try {
      const dishPrices: number[] = [];
      newDishes.forEach((dish: Dish) => {
        if (dish.price > 0) {
          dishPrices.push(dish.price);
        }
      });
  
      if (dishPrices.length === 0) return;
  
      const lowestPrice = Math.min(...dishPrices);
      const averagePrice = dishPrices.reduce((sum, price) => sum + price, 0) / dishPrices.length;
  
      const restaurantRef = doc(db, 'restaurants', restaurant?.uid || '');
      await updateDoc(restaurantRef, {
        lowestPrice,
        averagePrice
      });
    } catch (error) {
      console.error("Failed to update restaurant price stats:", error);
    }
  };
  

  useEffect(() => {
    fetchDishes();
  }, []);

  const updateDishAvailability = async (dishId: string, newAvailability: boolean) => {
    try {
      const dishRef = doc(db, 'dishes', dishId);
      await updateDoc(dishRef, {
        available: newAvailability
      });

      // Update local state
      setDishes(prevDishes => {
        const newDishes = { ...prevDishes };
        Object.keys(newDishes).forEach(category => {
          newDishes[category] = newDishes[category].map(dish => 
            dish.id === dishId ? { ...dish, available: newAvailability } : dish
          );
        });
        return newDishes;
      });
    } catch (error) {
      console.error('Error updating dish availability:', error);
      Alert.alert('Error', 'Failed to update dish availability');
    }
  };

  const deleteDish = async (dishId: string) => {
    Alert.alert(
      'Delete Dish',
      'Are you sure you want to delete this dish?',
      [
        {
          text: 'Cancel',
          style: 'cancel'
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const dishRef = doc(db, 'dishes', dishId);
              await deleteDoc(dishRef);

              // Update local state
              setDishes(prevDishes => {
                const newDishes = { ...prevDishes };
                Object.keys(newDishes).forEach(category => {
                  newDishes[category] = newDishes[category].filter(dish => dish.id !== dishId);
                });
                // Remove empty categories
                Object.keys(newDishes).forEach(category => {
                  if (newDishes[category].length === 0) {
                    delete newDishes[category];
                  }
                });
                updateRestaurantPriceStats(Object.values(newDishes).flat());
                return newDishes;
              });
              setCategories(Object.keys(dishes));
            } catch (error) {
              console.error('Error deleting dish:', error);
              Alert.alert('Error', 'Failed to delete dish');
            }
          }
        }
      ]
    );
  };

  const onRefresh = async () => {
    try {
      setRefreshing(true);
      fetchDishes()
    } catch (error) {
      console.error('Error refreshing dishes:', error);
      Alert.alert('Error', 'Failed to refresh dishes');
    } finally {
      setRefreshing(false);
    }
  };

  const renderDishItem = ({ item }: { item: Dish }) => (
    <View style={styles.dishContainer}>
      
      <Image 
        style={[styles.dishPic]} 
        source={{ uri: item.image }} 
        placeholder={{ uri: 'https://picsum.photos/10/15?blur=2' }}
        cachePolicy="memory-disk"
        transition={200}
      />

      <View style={styles.dishInfo}>
        <View style={styles.dishInfoRow}>
          <View style={{flexDirection: 'row', gap: 5, alignItems: 'center'}}>
            <View style={{ height: 16, width: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 3, borderWidth: 0.5, borderColor: item.veg ? "green" : "red" }}>
              <View style={{height: 10, width: 10, borderRadius: 5, backgroundColor: item.veg ? "green" : "red"}}></View>
            </View>
            <CustomText style={styles.dishInfoCol}>{item.name}</CustomText>
            <FontAwesome name='star' size={16} color={Colors[theme].primary} />
            <CustomText style={styles.dishInfoCol}>{(item.rating / item.ratingSize) || 0}</CustomText>
          </View>
          <CustomText style={styles.dishInfoCol}>₹{item.price}</CustomText>
        </View>
        <CustomText style={styles.dishDescription}>{item.description}</CustomText>
        <View style={styles.dishInfoRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <CustomText>Available</CustomText>
            <Switch
              value={item.available}
              onValueChange={(value) => updateDishAvailability(item.id, value)}
              trackColor={{ false: 'red', true: 'green' }}
              thumbColor={Colors[theme].primary}
            />
          </View>
          <TouchableOpacity 
            style={styles.deleteButton}
            onPress={() => deleteDish(item.id)}
          >
            <Ionicons name='trash' size={20} color={"red"} />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  const renderCategory = ({ item: category }: { item: string }) => (
    <View style={styles.categoryContainer}>
      <CustomText style={styles.categoryTitle}>{category.toUpperCase()}</CustomText>
      <FlatList
        data={dishes[category]}
        renderItem={renderDishItem}
        keyExtractor={item => item.id}
        scrollEnabled={false}
      />
    </View>
  );

  return (
      <View style={styles.container}>
        <CustomText style={styles.header}>Restaurant Menu</CustomText>
        <FlatList
          data={categories}
          renderItem={renderCategory}
          keyExtractor={item => item}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[Colors[theme].primary]}
              tintColor={Colors[theme].primary}
            />
          }
        />
        <TouchableOpacity onPress={()=> setModalVisible(true)} style={[styles.addDishButton, { backgroundColor: Colors[theme].primary }]}>
          <CustomText style={styles.addDishText}>Add Dish</CustomText>
          <Ionicons name="add" size={24} color={"white"}  />
        </TouchableOpacity>
        <AddDishModal
          visible={modalVisible}
          onAdd={(newDish: Dish)=> {
            updateRestaurantPriceStats(Object.values(dishes).flat().concat(newDish))
            fetchDishes();
          }}
          onClose={()=> setModalVisible(false)}
        />
      </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
    padding: 10,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  listContent: {
    paddingBottom: 80,
  },
  categoryContainer: {
    marginBottom: 20,
  },
  categoryTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  dishContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginBottom: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dishPic: {
    height: "100%",
    width: 100,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12
  },
  dishInfo: {
    flex: 1,
    padding: 10
  },
  dishInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
    alignItems: 'center'
  },
  dishInfoCol: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  dishName: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  dishDescription: {
    fontSize: 14,
    color: '#666',
  },
  dishDetails: {
    flexDirection: 'row',
    marginTop: 5,
  },
  availability: {
    fontSize: 12,
    color: '#666',
  },
  veg: {
    color: 'green',
  },
  nonVeg: {
    color: 'red',
  },
  price: {
    fontSize: 16,
    fontWeight: 'bold',
    marginHorizontal: 10,
  },
  deleteButton: {
    padding: 5,
  },
  deleteIcon: {
    fontSize: 16,
  },
  addButton: {
    backgroundColor: '#f0a500',
    padding: 15,
    borderRadius: 5,
    alignItems: 'center',
    marginVertical: 10,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  bottomNav: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#ddd',
    backgroundColor: '#fff',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  navItem: {
    alignItems: 'center',
  },
  navIcon: {
    fontSize: 20,
  },
  navText: {
    fontSize: 12,
    color: '#666',
  },
  addDishButton: { width: '95%', padding: 12, position: 'absolute', bottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 10, left: '5%' },
  addDishText: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white'
  }
});

export default MenuScreen;
