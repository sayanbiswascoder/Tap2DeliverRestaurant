/* eslint-disable react-hooks/exhaustive-deps */
// RestaurantSignupScreen.tsx
import CustomText from "@/components/CustomText";
import { Colors } from "@/constants/Colors";
import { useTheme } from "@/context/ThemeProvider";
import DateTimePicker from '@react-native-community/datetimepicker';
import { createUserWithEmailAndPassword, getAuth, onAuthStateChanged, signOut } from "@react-native-firebase/auth";
import { doc, GeoPoint, getDoc, getFirestore, setDoc } from "@react-native-firebase/firestore";
import * as Location from "expo-location";
import { router } from "expo-router";
import { getMessaging, getToken } from "firebase/messaging";
import { geohashForLocation } from "geofire-common";
import React, { useEffect, useState } from "react";
import {
  Alert,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import WebView from "react-native-webview";

const htmlContent = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta name="viewport" content="initial-scale=1.0, width=device-width" />
            <style>
                html, body, #map { height: 100%; margin: 0; padding: 0; }
                #map { width: 100%; height: 100%; }
            </style>
            <link rel="stylesheet" href="https://unpkg.com/leaflet/dist/leaflet.css" />
            <script src="https://unpkg.com/leaflet/dist/leaflet.js"></script>
        </head>
        <body>
            <div id="map"></div>
            <script>
                var lat = 23.16;
                var lng = 88.6;
                var zoom = 13;
                var map = L.map('map', {
                    zoomControl: true,
                    attributionControl: false,
                    tap: false,
                    dragging: true,
                }).setView([lat, lng], zoom); // Centered on Gangnapur

                // Add OpenStreetMap tile layer
                L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                    maxZoom: 19,
                }).addTo(map);

                // Add a marker on map click and send coordinates to React Native
                map.on('click', function(event) {
                    var lat = event.latlng.lat;
                    var lng = event.latlng.lng;

                    // Remove existing markers
                    if (window.marker) map.removeLayer(window.marker);

                    // Add new marker
                    window.marker = L.marker([lat, lng]).addTo(map);

                    // Send coordinates back to React Native
                    window.ReactNativeWebView.postMessage(JSON.stringify({ lat: lat, lng: lng }));
                });
            </script>
        </body>
        </html>
    `;

const RestaurantSignupScreen = () => {
  const { theme } = useTheme();
  const opacity = useSharedValue(1);
  const scale = useSharedValue(1);
  const auth = getAuth();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        router.replace("/");
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    opacity.value = 0.5;
    scale.value = 0.5;
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: withTiming(opacity.value, { duration: 300 }),
    transform: [{ scale: withTiming(scale.value, { duration: 300 }) }],
  }));

  return (
    <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
      <StatusBar backgroundColor={Colors[theme].primary} />
      <View style={styles.circle} />
      <Animated.Image style={[animatedStyle, styles.logo]} source={require("../assets/images/logofull.png")} />
      <RestaurantSignupForm />
    </View>
  );
};

// Define the type for opening hours structure
interface DayOpeningHours {
  openTime: string;
  closeTime: string;
  isOpen: boolean;
}

interface OpeningHours {
  [key: string]: DayOpeningHours;
}

// Initial state for opening hours
const initialOpeningHours: OpeningHours = {
  monday: { openTime: "09:00", closeTime: "22:00", isOpen: false },
  tuesday: { openTime: "09:00", closeTime: "22:00", isOpen: false },
  wednesday: { openTime: "09:00", closeTime: "22:00", isOpen: false },
  thursday: { openTime: "09:00", closeTime: "22:00", isOpen: false },
  friday: { openTime: "09:00", closeTime: "22:00", isOpen: false },
  saturday: { openTime: "09:00", closeTime: "22:00", isOpen: false },
  sunday: { openTime: "09:00", closeTime: "22:00", isOpen: false },
};

const daysOfWeek = [
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"
];

// Helper to convert "HH:MM" to minutes since midnight
function timeStringToMinutes(time: string) {
  const [h, m] = time.split(":").map(Number);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

// Helper to format Date to "HH:MM"
function formatTime(date: Date) {
  const h = date.getHours();
  const m = date.getMinutes();
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

const RestaurantSignupForm = () => {
    const [page, setPage] = useState(1);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [restaurantName, setRestaurantName] = useState("");
    const [ownerName, setOwnerName] = useState("");
    const [address, setAddress] = useState("");
    const [location, setLocation] = useState<number[]>([]);
    const [pinCode, setPINCode] = useState("");
    const [openingHours, setOpeningHours] = useState<OpeningHours>(initialOpeningHours);
    const [showTimePicker, setShowTimePicker] = useState<{
      day: string | null,
      field: "openTime" | "closeTime" | null,
      visible: boolean
    }>({ day: null, field: null, visible: false });
    const [openingHoursErrors, setOpeningHoursErrors] = useState<{ [key: string]: string }>({});
    const auth = getAuth();

    const getFCMToken = async () => {
        try {
            const messaging = getMessaging();
            const token = await getToken(messaging);
            return token;
        } catch (error) {
            console.error('Error getting FCM token:', error);
            return null;
        }
    };

    // Validate opening hours for all days
    const validateOpeningHours = () => {
      let errors: { [key: string]: string } = {};
      daysOfWeek.forEach(day => {
        if (openingHours[day].isOpen) {
          const open = openingHours[day].openTime;
          const close = openingHours[day].closeTime;
          // Validate format
          if (!/^\d{2}:\d{2}$/.test(open) || !/^\d{2}:\d{2}$/.test(close)) {
            errors[day] = "Invalid time format";
            return;
          }
          const openMins = timeStringToMinutes(open);
          const closeMins = timeStringToMinutes(close);
          if (openMins === null || closeMins === null) {
            errors[day] = "Invalid time value";
            return;
          }
          if (openMins >= closeMins) {
            errors[day] = "Open time must be before close time";
            return;
          }
        }
      });
      setOpeningHoursErrors(errors);
      return Object.keys(errors).length === 0;
    };

    const handleSignup = async () => {
        if (password !== confirmPassword) {
            Alert.alert("Passwords do not match");
            return;
        }
        if (!validateOpeningHours()) {
            Alert.alert("Invalid Opening Hours", "Please check the opening and closing times for each day.");
            return;
        }
        try {
            const db = getFirestore()
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const uid = userCredential.user.uid;

            // checking if the user is not a restaurant or rider
            const userSnap = await getDoc(doc(db, "users", uid));
            const riderSnap = await getDoc(doc(db, "riders", uid));

            if(userSnap.exists() || riderSnap.exists()) {
              Alert.alert("Signup Failed", "You can't login in this app with a user or rider ID");
              signOut(auth)
              return;
            }

            const fcmToken = await getFCMToken();
            
            await setDoc(doc(db, "restaurants", uid), {
                name: restaurantName,
                ownerName,
                email,
                categories: [],
                servicablePinCodes: [],
                rating: 0,
                fcmToken,
                address: {
                    address,
                    location: new GeoPoint(location[0], location[1]),
                    geohash: geohashForLocation([location[0], location[1]]),
                    pinCode
                },
                openingHours,
                createdAt: new Date(),
            });

            router.replace('/');
        } catch (error: any) {
            console.error("Signup Error:", error);
            Alert.alert("Signup failed", error?.message);
        }
    };

  const getCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      console.log("Permission to access location was denied");
      return;
    }
    const location = await Location.getCurrentPositionAsync();
    setLocation([location.coords.latitude, location.coords.longitude]);
  };

  const handleMapMessage = (event: { nativeEvent: { data: string } }) => {
    const { data } = event.nativeEvent;
    const coordinates = JSON.parse(data); // Expecting { lat: number, lng: number }
    setLocation([coordinates.lat.toFixed(6), coordinates.lng.toFixed(6)])
  };

  // Handler for updating opening hours state
  const handleOpeningHoursChange = (day: string, field: "openTime" | "closeTime" | "isOpen", value: string | boolean) => {
    setOpeningHours(prevHours => ({
      ...prevHours,
      [day]: {
        ...prevHours[day],
        [field]: value,
      },
    }));
    // Remove error for this day if any
    setOpeningHoursErrors(prev => {
      const { [day]: _, ...rest } = prev;
      return rest;
    });
  };

  // Show DateTimePicker for a given day and field
  const showPicker = (day: string, field: "openTime" | "closeTime") => {
    setShowTimePicker({ day, field, visible: true });
  };

  // Handle DateTimePicker change
  const onTimeChange = (event: any, selectedDate?: Date) => {
    if (Platform.OS === "android") {
      setShowTimePicker({ day: null, field: null, visible: false });
    }
    if (showTimePicker.day && showTimePicker.field && selectedDate) {
      const timeStr = formatTime(selectedDate);
      handleOpeningHoursChange(showTimePicker.day, showTimePicker.field, timeStr);
    }
  };

  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page === 3) {
        setPage(2);
        return true;
      }
      if (page === 2) {
        setPage(1);
        return true;
      }
      return false;
    });

    return () => backHandler.remove();
  }, [page]);

  return (
    <View style={styles.container}>
      <CustomText style={styles.title}>Restaurant Sign Up</CustomText>
      {page === 1 ? (
          <>
            <TextInput 
              placeholder="Restaurant Name" 
              style={styles.input} 
              value={restaurantName} 
              onChangeText={setRestaurantName}
              placeholderTextColor="#666"
            />
            <TextInput
              placeholder="Owner's Name" 
              style={styles.input} 
              value={ownerName} 
              onChangeText={setOwnerName}
              placeholderTextColor="#666"
            />
            <TextInput
              placeholder="Email" 
              style={styles.input} 
              value={email} 
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholderTextColor="#666"
            />
            <TextInput 
              placeholder="Password" 
              style={styles.input} 
              secureTextEntry 
              value={password} 
              onChangeText={setPassword}
              placeholderTextColor="#666"
            />
            <TextInput 
              placeholder="Confirm Password" 
              style={styles.input} 
              secureTextEntry 
              value={confirmPassword} 
              onChangeText={setConfirmPassword}
              placeholderTextColor="#666"
            />
            <TouchableOpacity style={[styles.button, { backgroundColor: Colors["light"].primary }]} onPress={()=> setPage(2)}>
              <CustomText style={{ color: "#FFF", fontWeight: "bold" }}>Next</CustomText>
            </TouchableOpacity>
          </>
        ) : page === 2 ? (
        <>
          <TextInput 
            placeholder="Address"
            style={styles.input}
            value={address} 
            onChangeText={setAddress}
            placeholderTextColor="#666"
          />
          <TextInput
            placeholder="PIN Code" 
            style={styles.input} 
            value={pinCode} 
            onChangeText={setPINCode}
            placeholderTextColor="#666"
            keyboardType="numeric"
          />
          <View style={{ flexDirection: 'row', justifyContent: 'space-around', gap: 10 }}>
            <TextInput
              placeholder="Latitude" 
              style={[styles.input, { width: '48%' }]} 
              value={location[0]?.toString()} 
              onChangeText={(lat: string) => setLocation([Number.parseFloat(lat), location[1]])}
              placeholderTextColor="#666"
              keyboardType="numeric"
            />
            <TextInput
              placeholder="Longitude" 
              style={[styles.input, { width: '48%' }]} 
              value={location[1]?.toString()} 
              onChangeText={(long: string) => setLocation([location[0], Number.parseFloat(long)])}
              placeholderTextColor="#666"
              keyboardType="numeric"
            />
          </View>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: Colors["light"].primary }]}
            onPress={getCurrentLocation}
          >
            <CustomText style={{ color: "#FFF", fontWeight: "bold" }}>Get current location</CustomText>
          </TouchableOpacity>
          <CustomText style={{ fontWeight: "bold", marginTop: 10 }}>Or Choose from Map</CustomText>
          <View style={{ height: 250, width: "100%", marginVertical: 10 }}>
                <WebView
                  originWhitelist={["*"]}
                  source={{ html: htmlContent }}
                  onMessage={handleMapMessage}
                  style={styles.webView}
                  androidLayerType="hardware"
                  javaScriptEnabled={true}
                  mixedContentMode="always"
                  domStorageEnabled={true}
                  nestedScrollEnabled={true}
                  zoomEnabled={true}
                />
              </View>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: Colors["light"].primary }]}
            onPress={() => setPage(3)}
          >
            <CustomText style={{ color: "#FFF", fontWeight: "bold" }}>Next</CustomText>
          </TouchableOpacity>
        </>
      ) : (
        <ScrollView style={{ width: "100%" }}>
          <CustomText style={styles.subtitle}>Set Opening Hours</CustomText>
          {daysOfWeek.map((day) => (
            <View key={day} style={styles.dayContainer}>
              <CustomText style={styles.dayText}>{day.charAt(0).toUpperCase() + day.slice(1)}</CustomText>
              <Switch
                trackColor={{ false: "#767577", true: Colors["light"].primary }}
                thumbColor={openingHours[day].isOpen ? "#f4f3f4" : "#f4f3f4"}
                ios_backgroundColor="#3e3e3e"
                onValueChange={(value) => handleOpeningHoursChange(day, "isOpen", value)}
                value={openingHours[day].isOpen}
              />
              {openingHours[day].isOpen && (
                <View style={styles.timeInputsContainer}>
                  <Pressable
                    style={[styles.input, styles.timeInput, { justifyContent: "center" }]}
                    onPress={() => showPicker(day, "openTime")}
                  >
                    <CustomText>
                      {openingHours[day].openTime ? openingHours[day].openTime : "Open (HH:MM)"}
                    </CustomText>
                  </Pressable>
                  <Pressable
                    style={[styles.input, styles.timeInput, { justifyContent: "center" }]}
                    onPress={() => showPicker(day, "closeTime")}
                  >
                    <CustomText>
                      {openingHours[day].closeTime ? openingHours[day].closeTime : "Close (HH:MM)"}
                    </CustomText>
                  </Pressable>
                  {showTimePicker.visible &&
                    showTimePicker.day === day &&
                    (showTimePicker.field === "openTime" || showTimePicker.field === "closeTime") && (
                      <DateTimePicker
                        value={
                          (() => {
                            const t = openingHours[day][showTimePicker.field!];
                            if (/^\d{2}:\d{2}$/.test(t)) {
                              const [h, m] = t.split(":").map(Number);
                              const d = new Date();
                              d.setHours(h, m, 0, 0);
                              return d;
                            }
                            // fallback to 09:00 for open, 22:00 for close
                            const d = new Date();
                            if (showTimePicker.field === "openTime") d.setHours(9, 0, 0, 0);
                            else d.setHours(22, 0, 0, 0);
                            return d;
                          })()
                        }
                        mode="time"
                        is24Hour={true}
                        display={Platform.OS === "ios" ? "spinner" : "default"}
                        onChange={(event, selectedDate) => {
                          if (event.type === "set" && selectedDate) {
                            onTimeChange(event, selectedDate);
                          } else if (event.type === "dismissed" || Platform.OS === "android") {
                            setShowTimePicker({ day: null, field: null, visible: false });
                          }
                        }}
                      />
                    )
                  }
                </View>
              )}
              {openingHoursErrors[day] && (
                <CustomText style={{ color: "red", fontSize: 12, flex: 1 }}>
                  {openingHoursErrors[day]}
                </CustomText>
              )}
            </View>
          ))}
          <TouchableOpacity
            style={[styles.button, { backgroundColor: Colors["light"].primary, marginTop: 20 }]}
            onPress={handleSignup}
          >
            <CustomText style={{ color: "#FFF", fontWeight: "bold" }}>Sign Up</CustomText>
          </TouchableOpacity>
        </ScrollView>
      )}
      
      <TouchableOpacity onPress={() => router.replace("/login")} style={{ marginTop: 10 }}>
        <CustomText>Already registered? 
          <CustomText style={{ color: "#0909FF", fontWeight: "bold" }}>
            Log In
          </CustomText>
        </CustomText>
      </TouchableOpacity>
    </View>
  );
};

export default RestaurantSignupScreen;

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
  subtitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#000",
    marginBottom: 15,
    alignSelf: 'flex-start',
  },
  input: {
    color: "#000",
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 5,
    padding: 10,
    marginVertical: 5,
    width: "100%",
  },
  webView: {
    flex: 1,
  },
  button: {
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    width: "100%",
    alignItems: "center",
  },
  dayContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 10,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    flexWrap: 'wrap',
  },
  dayText: {
    fontSize: 16,
    fontWeight: 'bold',
    flex: 1,
  },
  timeInputsContainer: {
    flexDirection: 'row',
    flex: 2,
    justifyContent: 'space-between',
    marginLeft: 10,
  },
  timeInput: {
    width: '48%',
    marginVertical: 0,
    paddingVertical: 8,
    fontSize: 14,
    alignItems: "center",
    justifyContent: "center",
  }
});
