// RestaurantAuthScreen.tsx
import CustomText from "@/components/CustomText";
import { Colors } from "@/constants/Colors";
import { getAuth, signInWithEmailAndPassword, signOut } from "@react-native-firebase/auth";
import { doc, getDoc, getFirestore, setDoc } from "@react-native-firebase/firestore";
import { getMessaging, getToken, requestPermission } from "@react-native-firebase/messaging";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View
} from "react-native";

const RestaurantAuthScreen = () => {
  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <RestaurantLoginForm />
    </View>
  );
};

const RestaurantLoginForm = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const auth = getAuth();
  const db = getFirestore();

  const handleLogin = async () => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const restaurantDoc = await getDoc(doc(db, "restaurants", userCredential.user.uid));
      
      if (!restaurantDoc.exists()) {
        await signOut(auth);
        throw new Error("This account is not registered as a restaurant");
      } else {
        const messaging = getMessaging();
        await requestPermission(messaging);

        // Get the token
        const token = await getToken(messaging);
        await setDoc(doc(db, "restaurants", userCredential.user.uid), {
          fcmToken: token
        }, { merge: true });
        router.replace("/(tabs)")
      }
    } catch (error: any) {
      console.error("Login Error:", error);
      Alert.alert("Login failed", error.message);
    }
  };

  return (
    <View style={styles.container}>
      <CustomText style={styles.title}>Restaurant Log In</CustomText>
      <TextInput 
        placeholder="Email" 
        placeholderTextColor={"black"}
        style={styles.input} 
        value={email} 
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <TextInput 
        placeholder="Password" 
        placeholderTextColor={"black"}
        style={styles.input} 
        secureTextEntry 
        value={password} 
        onChangeText={setPassword}
      />
      <TouchableOpacity
        style={[styles.button, { backgroundColor: Colors["light"].primary }]}
        onPress={handleLogin}
      >
        <CustomText style={{ color: "#FFF", fontWeight: "bold" }}>Log In</CustomText>
      </TouchableOpacity>
      <TouchableOpacity onPress={() => router.replace("/signup")} style={{ marginTop: 10 }}>
          <CustomText>New to the platform?
            <CustomText style={{ color: "#0909FF", fontWeight: "bold" }}>
              Sign Up
            </CustomText>
          </CustomText>
        </TouchableOpacity>
    </View>
  );
};

export default RestaurantAuthScreen;

const styles = StyleSheet.create({
  circle: {
    height: 500,
    width: 500,
    borderRadius: 250,
    backgroundColor: "#face78",
    position: "absolute",
    left: -270,
    top: -230,
    overflow: "hidden",
  },
  logo: {
    position: "absolute",
    alignSelf: "center",
  },
  container: {
    position: "absolute",
    width: "80%",
    maxWidth: 400,
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#000",
    marginBottom: 10,
  },
  input: {
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 5,
    padding: 10,
    marginVertical: 5,
    width: "100%",
    color: "#000"
  },
  button: {
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    width: "100%",
    alignItems: "center",
  },
});
