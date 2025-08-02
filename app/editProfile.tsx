/* eslint-disable react-hooks/exhaustive-deps */
import { storage } from '@/appwrite';
import CustomText from '@/components/CustomText';
import Header from '@/components/Header';
import { Colors } from '@/constants/Colors';
import { useCurrentRestaurant } from '@/context/CurrentRestaurantProvider';
import { useTheme } from '@/context/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { doc, GeoPoint, getDoc, getFirestore, updateDoc } from '@react-native-firebase/firestore';
import Constants from "expo-constants";
import * as ImagePicker from 'expo-image-picker';
import * as Location from "expo-location";
import { geohashForLocation } from 'geofire-common';

import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ID } from 'react-native-appwrite';
import WebView from "react-native-webview";

// Define types for opening hours
interface DaySchedule {
  openTime: string; // e.g., "09:00"
  closeTime: string; // e.g., "22:00"
  isOpen: boolean;
}

interface OpeningHours {
  monday: DaySchedule;
  tuesday: DaySchedule;
  wednesday: DaySchedule;
  thursday: DaySchedule;
  friday: DaySchedule;
  saturday: DaySchedule;
  sunday: DaySchedule;
}

const defaultDaySchedule: DaySchedule = {
  openTime: '09:00',
  closeTime: '22:00',
  isOpen: false, // Default to closed
};

const initialOpeningHours: OpeningHours = {
  monday: { ...defaultDaySchedule },
  tuesday: { ...defaultDaySchedule },
  wednesday: { ...defaultDaySchedule },
  thursday: { ...defaultDaySchedule },
  friday: { ...defaultDaySchedule },
  saturday: { ...defaultDaySchedule },
  sunday: { ...defaultDaySchedule },
};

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

// Helper to convert "HH:MM" to minutes since midnight
function timeStringToMinutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

// Helper to format Date to "HH:MM"
function formatTime(date: Date) {
  const h = date.getHours();
  const m = date.getMinutes();
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

const EditProfile = () => {
  const { theme } = useTheme();
  const { restaurant } = useCurrentRestaurant();
  const db = getFirestore()
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [image, setImage] = useState('')

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    phone: '',
    email: '',
    address: {
      address: '',
      location: {
        latitude: 0,
        longitude: 0,
      },
      geohash: "",
      pinCode: 100000
    },
    cuisine: '',
    openingHours: initialOpeningHours, // Changed to new structure
    image: '',
  });

  // State for DateTimePicker for opening hours
  const [pickerState, setPickerState] = useState<{
    visible: boolean;
    day: keyof OpeningHours | null;
    type: 'open' | 'close' | null;
  }>({ visible: false, day: null, type: null });

  // State for time validation errors
  const [timeErrors, setTimeErrors] = useState<{ [day in keyof OpeningHours]?: string }>({});

  useEffect(() => {
    const fetchRestaurantDetails = async () => {
      try {
        setLoading(true)
        const docRef = doc(db, 'restaurants', restaurant?.uid || "");
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const restaurantData = docSnap.data();

          const fetchedLocation = restaurantData?.address?.location;
          const latitude = fetchedLocation?.latitude || 0;
          const longitude = fetchedLocation?.longitude || 0;

          // Handle openingHours: Check if it's the new object structure or old string
          let hoursToSet: OpeningHours;
          if (restaurantData?.openingHours && typeof restaurantData.openingHours === 'object' && !Array.isArray(restaurantData.openingHours)) {
            // Assume it's the new structure, merge with defaults to ensure all days are present
            hoursToSet = { ...initialOpeningHours, ...restaurantData.openingHours };
          } else {
            // Old string format or missing, initialize with defaults
            hoursToSet = initialOpeningHours;
          }

          setFormData({
            name: restaurantData?.name || '',
            description: restaurantData?.description || '',
            phone: restaurantData?.phone || '',
            email: restaurantData?.email || '',
            address: {
              address: restaurantData?.address?.address || '',
              location: new GeoPoint(latitude, longitude), // Ensure GeoPoint is created
              geohash: geohashForLocation([latitude, longitude]),
              pinCode: Number.parseInt(restaurantData?.address?.pinCode || '0'), // Handle potential undefined/null
            },
            cuisine: restaurantData?.cuisine || '',
            openingHours: hoursToSet, // Set the new structure
            image: restaurantData?.image || '',
          });
          setImage(restaurantData?.image);
        }
      } catch (error) {
        console.error('Error fetching restaurant details:', error);
      } finally {
        setLoading(false)
      }
    };
    fetchRestaurantDetails();
  }, [restaurant]);

  // Validate all opening hours whenever they change
  useEffect(() => {
    const errors: { [day in keyof OpeningHours]?: string } = {};
    Object.keys(formData.openingHours).forEach((dayKey) => {
      const day = dayKey as keyof OpeningHours;
      const { openTime, closeTime, isOpen } = formData.openingHours[day];
      if (isOpen) {
        const openMins = timeStringToMinutes(openTime);
        const closeMins = timeStringToMinutes(closeTime);
        if (openMins >= closeMins) {
          errors[day] = "Open time must be before close time";
        }
      }
    });
    setTimeErrors(errors);
  }, [formData.openingHours]);

  const pickImage = async () => {
    const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissionResult.granted) {
      Alert.alert('Permission required', 'Permission to access images is required!');
      return;
    }
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1], // square aspect for profile
      quality: 1,
    });
    if (result.assets && result.assets.length > 0) {

      setFormData(prev => ({ ...prev, image: result.assets[0].uri }));
    }
  };

  const uriToFile = async (uri: string) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const fileName = uri.split('/').pop();
      const mimeType = blob.type || 'image/jpeg'; // Fallback to JPEG if type is unknown
      return new File([blob], fileName || '', { type: mimeType });
    } catch (error) {
      console.error('Error converting URI to File:', error);
      throw error;
    }
  };

  const uploadFile = async (path: string) => {
    try {
      const file = await uriToFile(path)
      const uplodedFile = await storage.createFile(Constants.expoConfig?.extra?.APPWRITE_BUCKET_ID, ID.unique(), { ...(file || {}), uri: path })
      if (image && image.includes('/files/')) {
        const fileId = image.split('/files/')[1].split('/')[0];
        try {
          await storage.deleteFile(Constants.expoConfig?.extra?.APPWRITE_BUCKET_ID, fileId);
        } catch (error) {
          console.error(error)
        }
      }
      return uplodedFile;
    } catch (error) {
      console.error(error)
    }
  }

  const handleSave = async () => {
    if (!formData.name.trim()) {
      Alert.alert('Error', 'Restaurant name is required');
      return;
    }

    // Check for any time errors before saving
    const hasTimeError = Object.values(timeErrors).some(Boolean);
    if (hasTimeError) {
      Alert.alert('Error', 'Please fix the opening hours errors before saving.');
      return;
    }

    setSaving(true);
    try {
      const restaurantRef = doc(db, 'restaurants', restaurant?.uid || "");
      const uploadedImage = await uploadFile(formData.image)
      await updateDoc(restaurantRef, {
        name: formData.name.trim(),
        description: formData.description.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim(),
        address: formData.address,
        cuisine: formData.cuisine.trim(),
        openingHours: formData.openingHours, // Updated to new structure
        image: `https://fra.cloud.appwrite.io/v1/storage/buckets/${Constants.expoConfig?.extra?.APPWRITE_BUCKET_ID}/files/${uploadedImage?.$id}/view?project=${Constants.expoConfig?.extra?.APPWRITE_PROJECT_ID}`,
        updatedAt: new Date(),
      });

      Alert.alert('Success', 'Profile updated successfully!');
    } catch (error) {
      console.error('Error updating profile:', error);
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleMapMessage = (event: { nativeEvent: { data: string } }) => {
    const { data } = event.nativeEvent;
    const coordinates = JSON.parse(data); // Expecting { lat: number, lng: number }
    setFormData(prev => ({
      ...prev,
      address: {
        ...prev.address,
        location: new GeoPoint(Number.parseFloat(coordinates.lat), Number.parseFloat(coordinates.lng)),
        geohash: geohashForLocation([Number.parseFloat(coordinates.lat), Number.parseFloat(coordinates.lng)])
      }
    }))
  };

  const getCurrentLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      console.log("Permission to access location was denied");
      return;
    }
    const location = await Location.getCurrentPositionAsync();
    setFormData(prev => ({
      ...prev,
      address: {
        ...prev.address,
        location: new GeoPoint(location.coords.latitude, location.coords.longitude),
        geohash: geohashForLocation([location.coords.latitude, location.coords.longitude])
      }
    }));
  };

  // Handler for showing DateTimePicker
  const showTimePicker = (day: keyof OpeningHours, type: 'open' | 'close') => {
    setPickerState({ visible: true, day, type });
  };

  // Handler for DateTimePicker change
  const handleTimeChange = (event: any, selectedDate?: Date) => {
    if (!pickerState.day || !pickerState.type) {
      setPickerState({ visible: false, day: null, type: null });
      return;
    }
    if (event.type === "dismissed" || !selectedDate) {
      setPickerState({ visible: false, day: null, type: null });
      return;
    }
    const timeStr = formatTime(selectedDate);
    setFormData(prev => {
      const prevDaySchedule = prev.openingHours[pickerState.day!];
      const newDaySchedule = {
        ...prevDaySchedule,
        [pickerState.type === 'open' ? 'openTime' : 'closeTime']: timeStr,
      };
      return {
        ...prev,
        openingHours: {
          ...prev.openingHours,
          [pickerState.day!]: newDaySchedule,
        }
      }
    });
    setPickerState({ visible: false, day: null, type: null });
  };

  if (loading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: Colors[theme].background }]}>
        <ActivityIndicator size="large" color={Colors[theme].primary} />
        <CustomText style={[styles.loadingText, { color: Colors[theme].text }]}>Loading profile...</CustomText>
      </View>
    );
  }

  return (
    <>
      <Header title='Edit Profile' />
      <ScrollView style={[styles.container, { backgroundColor: Colors[theme].background }]}>
        {/* Profile Image Section */}
        <View style={styles.imageSection}>
          <TouchableOpacity style={styles.imageContainer} onPress={pickImage}>
            {formData.image ? (
              <Image source={{ uri: formData.image }} style={styles.profileImage} />
            ) : (
              <View style={[styles.placeholderImage, { backgroundColor: Colors[theme].secondary }]}>
                <Ionicons name="camera" size={40} color={Colors[theme].primary} />
              </View>
            )}
            <View style={[styles.editOverlay, { backgroundColor: Colors[theme].primary }]}>
              <Ionicons name="pencil" size={20} color="white" />
            </View>
          </TouchableOpacity>
          <CustomText style={[styles.imageText, { color: Colors[theme].text2 }]}>
            Tap to change profile image
          </CustomText>
        </View>

        {/* Form Section */}
        <View style={styles.formContainer}>
          <View style={styles.inputContainer}>
            <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>Restaurant Name *</CustomText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: Colors[theme].secondary,
                  color: Colors[theme].text,
                  borderColor: Colors[theme].text2,
                }
              ]}
              value={formData.name}
              onChangeText={(text) => setFormData(prev => ({ ...prev, name: text }))}
              placeholder="Enter restaurant name"
              placeholderTextColor={Colors[theme].text2}
            />
          </View>

          <View style={styles.inputContainer}>
            <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>Description</CustomText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: Colors[theme].secondary,
                  color: Colors[theme].text,
                  borderColor: Colors[theme].text2,
                },
                styles.multilineInput
              ]}
              value={formData.description}
              onChangeText={(text) => setFormData(prev => ({ ...prev, description: text }))}
              placeholder="Tell customers about your restaurant"
              placeholderTextColor={Colors[theme].text2}
              multiline={true}
            />
          </View>

          <View style={styles.inputContainer}>
            <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>Phone Number</CustomText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: Colors[theme].secondary,
                  color: Colors[theme].text,
                  borderColor: Colors[theme].text2,
                }
              ]}
              value={formData.phone}
              onChangeText={(text) => setFormData(prev => ({ ...prev, phone: text }))}
              placeholder="Enter phone number"
              placeholderTextColor={Colors[theme].text2}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputContainer}>
            <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>Email</CustomText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: Colors[theme].secondary,
                  color: Colors[theme].text,
                  borderColor: Colors[theme].text2,
                }
              ]}
              value={formData.email}
              onChangeText={(text) => setFormData(prev => ({ ...prev, email: text }))}
              placeholder="Enter email address"
              placeholderTextColor={Colors[theme].text2}
              keyboardType="email-address"
            />
          </View>

          <View style={styles.inputContainer}>
            <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>Cuisine Type</CustomText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: Colors[theme].secondary,
                  color: Colors[theme].text,
                  borderColor: Colors[theme].text2,
                }
              ]}
              value={formData.cuisine}
              onChangeText={(text) => setFormData(prev => ({ ...prev, cuisine: text }))}
              placeholder="e.g., Italian, Mexican, Asian"
              placeholderTextColor={Colors[theme].text2}
            />
          </View>

          {/* Opening Hours Section - New Implementation */}
          <View style={styles.sectionHeader}>
            <CustomText style={[styles.sectionTitle, { color: Colors[theme].text }]}>Opening Hours</CustomText>
          </View>

          {Object.keys(formData.openingHours).map((dayKey) => {
            const day = dayKey as keyof OpeningHours;
            const daySchedule = formData.openingHours[day];
            const dayDisplayName = day.charAt(0).toUpperCase() + day.slice(1); // Capitalize first letter

            // Parse open/close time to Date objects for DateTimePicker
            const [openHour, openMinute] = daySchedule.openTime.split(':').map(Number);
            const [closeHour, closeMinute] = daySchedule.closeTime.split(':').map(Number);
            const openDate = new Date();
            openDate.setHours(openHour, openMinute, 0, 0);
            const closeDate = new Date();
            closeDate.setHours(closeHour, closeMinute, 0, 0);

            return (
              <View key={day} style={[styles.dayScheduleContainer, { borderColor: Colors[theme].text2 + '30' }]}>
                <View style={styles.dayHeader}>
                  <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>{dayDisplayName}</CustomText>
                  <Switch
                    trackColor={{ false: Colors[theme].text2, true: Colors[theme].primary }}
                    thumbColor={daySchedule.isOpen ? Colors[theme].primary : Colors[theme].background}
                    ios_backgroundColor={Colors[theme].text2}
                    onValueChange={(value) =>
                      setFormData(prev => ({
                        ...prev,
                        openingHours: {
                          ...prev.openingHours,
                          [day]: { ...daySchedule, isOpen: value },
                        },
                      }))
                    }
                    value={daySchedule.isOpen}
                  />
                </View>
                {daySchedule.isOpen && (
                  <View style={styles.timeInputsContainer}>
                    <View style={styles.timeInputWrapper}>
                      <CustomText style={[styles.inputLabel, { color: Colors[theme].text, fontSize: 14 }]}>Open Time</CustomText>
                      <TouchableOpacity
                        style={[
                          styles.input,
                          styles.timeInput,
                          {
                            backgroundColor: Colors[theme].secondary,
                            borderColor: Colors[theme].text2,
                            justifyContent: 'center',
                          }
                        ]}
                        onPress={() => showTimePicker(day, 'open')}
                        activeOpacity={0.7}
                      >
                        <CustomText style={{ color: Colors[theme].text, fontSize: 16 }}>
                          {daySchedule.openTime}
                        </CustomText>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.timeInputWrapper}>
                      <CustomText style={[styles.inputLabel, { color: Colors[theme].text, fontSize: 14 }]}>Close Time</CustomText>
                      <TouchableOpacity
                        style={[
                          styles.input,
                          styles.timeInput,
                          {
                            backgroundColor: Colors[theme].secondary,
                            borderColor: Colors[theme].text2,
                            justifyContent: 'center',
                          }
                        ]}
                        onPress={() => showTimePicker(day, 'close')}
                        activeOpacity={0.7}
                      >
                        <CustomText style={{ color: Colors[theme].text, fontSize: 16 }}>
                          {daySchedule.closeTime}
                        </CustomText>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
                {daySchedule.isOpen && timeErrors[day] && (
                  <CustomText style={{ color: 'red', marginTop: 4, fontSize: 13 }}>
                    {timeErrors[day]}
                  </CustomText>
                )}
              </View>
            );
          })}

          {/* DateTimePicker for time selection */}
          {pickerState.visible && pickerState.day && pickerState.type && (() => {
            const daySchedule = formData.openingHours[pickerState.day!];
            const timeStr = pickerState.type === 'open' ? daySchedule.openTime : daySchedule.closeTime;
            const [hour, minute] = timeStr.split(':').map(Number);
            const date = new Date();
            date.setHours(hour, minute, 0, 0);
            return (
              <DateTimePicker
                value={date}
                mode="time"
                is24Hour={true}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleTimeChange}
              />
            );
          })()}

          {/* Address Section */}
          <View style={styles.sectionHeader}>
            <CustomText style={[styles.sectionTitle, { color: Colors[theme].text }]}>Address Information</CustomText>
          </View>

          <View style={styles.inputContainer}>
            <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>Street Address</CustomText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: Colors[theme].secondary,
                  color: Colors[theme].text,
                  borderColor: Colors[theme].text2,
                }
              ]}
              value={formData.address.address}
              onChangeText={(text) => setFormData(prev => ({
                ...prev,
                address: { ...prev.address, address: text }
              }))}
              placeholder="Enter street address"
              placeholderTextColor={Colors[theme].text2}
            />
          </View>

          <View style={styles.inputContainer}>
            <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>PIN Code</CustomText>
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: Colors[theme].secondary,
                  color: Colors[theme].text,
                  borderColor: Colors[theme].text2,
                }
              ]}
              value={formData.address.pinCode.toString()}
              onChangeText={(text) => setFormData(prev => ({
                ...prev,
                address: { ...prev.address, pinCode: Number.parseInt(text || '0') } // Added default '0' for safety
              }))}
              placeholder="Enter ZIP code"
              placeholderTextColor={Colors[theme].text2}
              keyboardType="numeric"
            />
          </View>

          <View style={[styles.inputContainer, { flexDirection: 'row', justifyContent: 'space-between' }]}>
            <View style={{ width: '48%' }}>
              <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>Latitude</CustomText>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: Colors[theme].secondary,
                    color: Colors[theme].text,
                    borderColor: Colors[theme].text2,
                  }
                ]}
                value={formData.address.location.latitude.toString()}
                onChangeText={(text) => setFormData(prev => ({
                  ...prev,
                  address: { ...prev.address, location: new GeoPoint(Number.parseFloat(text || '0'), formData.address.location?.longitude || 0) } // Added default '0' for safety
                }))}
                placeholder="Enter Latitude"
                placeholderTextColor={Colors[theme].text2}
                keyboardType="numeric"
              />
            </View>
            <View style={{ width: '48%' }}>
              <CustomText style={[styles.inputLabel, { color: Colors[theme].text }]}>Longitude</CustomText>
              <TextInput
                style={[
                  styles.input,
                  {
                    backgroundColor: Colors[theme].secondary,
                    color: Colors[theme].text,
                    borderColor: Colors[theme].text2,
                  }
                ]}
                value={formData.address.location.longitude.toString()}
                onChangeText={(text) => setFormData(prev => ({
                  ...prev,
                  address: { ...prev.address, location: new GeoPoint(formData.address.location?.latitude || 0, Number.parseFloat(text || '0')) } // Added default '0' for safety
                }))}
                placeholder="Enter Longitude"
                placeholderTextColor={Colors[theme].text2}
                keyboardType="numeric"
              />
            </View>
          </View>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: Colors["light"].primary }]}
            onPress={getCurrentLocation}
          >
            <CustomText style={{ color: "#FFF", fontWeight: "bold" }}>Get current location</CustomText>
          </TouchableOpacity>
          <CustomText style={{ fontWeight: "bold", alignSelf: 'center', marginTop: 10 }}>Or Choose from Map</CustomText>
          <View style={{ height: 250, width: "100%", marginTop: 10 }}>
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
        </View>

        {/* Save Button */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[
              styles.saveButton,
              { backgroundColor: Colors[theme].primary },
              saving && styles.disabledButton
            ]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <View style={styles.buttonContent}>
                <ActivityIndicator size="small" color="white" />
                <CustomText style={styles.saveButtonText}>Saving...</CustomText>
              </View>
            ) : (
              <CustomText style={styles.saveButtonText}>Save Changes</CustomText>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </>
  );
};

export default EditProfile;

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
    marginTop: 16,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingTop: 40,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 0, 0, 0.1)',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginLeft: 16,
    color: 'white',
  },
  headerSubtitle: {
    fontSize: 14,
    marginLeft: 16,
    color: 'white',
    opacity: 0.8,
  },
  imageSection: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  imageContainer: {
    position: 'relative',
    marginBottom: 12,
  },
  profileImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
  },
  placeholderImage: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(0, 0, 0, 0.1)',
    borderStyle: 'dashed',
  },
  editOverlay: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'white',
  },
  imageText: {
    fontSize: 14,
    textAlign: 'center',
  },
  formContainer: {
    padding: 20,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 16,
  },
  multilineInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  sectionHeader: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfWidth: {
    width: '48%',
  },
  webView: {
    flex: 1,
  },
  button: {
    paddingVertical: 8,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10, // Added margin for spacing
  },
  buttonContainer: {
    padding: 20,
    paddingBottom: 40,
  },
  saveButton: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.6,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  saveButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  // New styles for opening hours
  dayScheduleContainer: {
    marginBottom: 15,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  dayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  timeInputsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  timeInputWrapper: {
    width: '48%',
  },
  timeInput: {
    paddingVertical: 8, // Make it slightly smaller than main inputs
  },
});
