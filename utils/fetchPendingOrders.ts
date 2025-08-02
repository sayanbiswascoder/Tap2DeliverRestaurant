import { collection, doc, getDoc, getDocs, getFirestore, query, where } from '@react-native-firebase/firestore';

export interface PendingOrder {
  id: string;
  items: {
    name: string;
    quantity: number;
    price: number;
    appliedOffer: any;
  }[];
  totalAmount: number;
  status: 'PLACED' | 'ACEPTED' | 'PICKED' | 'DELEVERED';
  createdAt: Date;
  restaurantId: string;
}

export const fetchPendingOrders = async (restaurant: string): Promise<PendingOrder[]> => {
  try {
    const db = getFirestore()
    const dishesRef = collection(db, 'orders');
    
    // Query dishes that are pending for the specified restaurant
    const q = query(
      dishesRef,
      where('restaurantId', '==', restaurant),
      where('status', '==', 'PLACED')
    );

    const querySnapshot = await getDocs(q);
    
    const orders: PendingOrder[] = [];
    for (const orderDoc of querySnapshot.docs) {
      const data = orderDoc.data();
      const items = await Promise.all(
        data.items.map(async (item: { id: string; qty: number }) => {
          const dishDoc = await getDoc(doc(db, 'dishes', item.id));
          const dishData = dishDoc.data();
          
          return {
            name: dishData?.name || 'Unknown Dish',
            quantity: item.qty,
            price: dishData?.price || 0
          };
        })
      );

      orders.push({
        id: orderDoc.id,
        items,
        totalAmount: data.itemTotal,
        status: 'PLACED',
        createdAt: data.createdAt?.toDate() || new Date(),
        restaurantId: data.restaurantId,
      });
    }

    // Sort orders by creation date (newest first)
    return orders.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  } catch (error) {
    console.error('Error fetching pending orders:', error);
    throw error;
  }
};
