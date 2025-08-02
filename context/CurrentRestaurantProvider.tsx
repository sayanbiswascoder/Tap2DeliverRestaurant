/* eslint-disable react-hooks/exhaustive-deps */
import { FirebaseAuthTypes, getAuth } from "@react-native-firebase/auth";
import { createContext, useContext, useEffect, useState } from "react";

type Restaurant = FirebaseAuthTypes.User | null | undefined;

const CurrentRestaurantContext = createContext<{ restaurant: Restaurant }>({
    restaurant: undefined,
});

export const CurrentRestaurantProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const [restaurant, setRestaurant] = useState<Restaurant>(null);
  const auth = getAuth();
  useEffect(() => {
    const unsubscribe = auth.onAuthStateChanged((restaurant) => {
      
      setRestaurant(restaurant);
    });

    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);
  return (
    <CurrentRestaurantContext.Provider value={{ restaurant }}>
      {children}
    </CurrentRestaurantContext.Provider>
  );
};

export const useCurrentRestaurant = () => {
  return useContext(CurrentRestaurantContext);
};
