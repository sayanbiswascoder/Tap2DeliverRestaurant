import { useCurrentRestaurant } from '@/context/CurrentRestaurantProvider';
import { addDoc, arrayUnion, collection, doc, getDoc, getFirestore, updateDoc } from "@react-native-firebase/firestore";
import { Picker } from '@react-native-picker/picker';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { ID } from 'react-native-appwrite';
import Modal from 'react-native-modal';
import { storage } from '../appwrite';
import CustomText from './CustomText';

interface AddDishModalProps {
  visible: boolean;
  onAdd: (dish: any) => void;
  onClose: () => void;
}

const AddDishModal: React.FC<AddDishModalProps> = ({ visible, onAdd, onClose }) => {
  const { restaurant } = useCurrentRestaurant();
  const db = getFirestore()
  const [dishName, setDishName] = useState('');
  const [dishPic, setDishPic] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [isVeg, setIsVeg] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategory, setNewCategory] = useState('');

  const pickDishPic = async () => {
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
      setDishPic(result.assets[0].uri);
    }
  };

  const uriToFile = async (uri: string) => {
    try {
      const response = await fetch(uri);
      const blob = await response.blob();
      const fileName = uri.split('/').pop() || '';
      const mimeType = blob.type || 'image/jpeg'; // Fallback to JPEG if type is unknown
      return new File([blob], fileName, { type: mimeType });
    } catch (error) {
      console.error('Error converting URI to File:', error);
      throw error;
    }
  };

  const uploadFile = async(path: string) => {
    try {
      const file = await uriToFile(path)
      const uplodedFile = await storage.createFile('684d0d8c002d88b96909', ID.unique(), {...(file || {}), uri: path})
      return uplodedFile;
    } catch (error) {
      console.error(error)
    }
  }

  const handleSave = async () => {
    if (!dishName || (!category && !isAddingCategory) || !description || !price || !dishPic) {
      Alert.alert('Error', 'Please fill in all required fields');
      return;
    }

    try {
      // If adding new category, update restaurant document first
      if (isAddingCategory && newCategory) {
        const restaurantRef = doc(db, "restaurants", restaurant?.uid || "");
        await updateDoc(restaurantRef, {
          categories: arrayUnion(newCategory)
        });
        setCategories(prev => [...prev, newCategory]);
        setCategory(newCategory); // Set the new category as selected
      }

      const dishesCollection = collection(db, 'dishes');
      const uploadedDishPic = await uploadFile(dishPic)

      if (!uploadedDishPic) throw Error("Failed to upload image");
      const newDish = {
        name: dishName,
        image: `https://fra.cloud.appwrite.io/v1/storage/buckets/684d0d8c002d88b96909/files/${uploadedDishPic?.$id}/view?project=684c38d1000b0cf73531`,
        rating: 0,
        restaurantId: restaurant?.uid,
        category: isAddingCategory ? newCategory : category,
        description,
        price: parseFloat(price),
        veg: isVeg,
        available: true, // New dishes are available by default
        createdAt: new Date().toISOString()
      };

      await addDoc(dishesCollection, newDish);
      onAdd(newDish)
      
      // Reset form
      setDishName('');
      setCategory('');
      setDescription('');
      setPrice('');
      setIsVeg(false);
      setNewCategory('');
      setIsAddingCategory(false);
      
      onClose();
    } catch (error) {
      console.error('Error adding dish:', error);
      Alert.alert('Error', 'Failed to add dish. Please try again.');
    }
  };

  useEffect(() => {
    const fetchCategories = async () => {
      if (restaurant?.uid) {
        try {
          const restaurantDoc = await getDoc(doc(db, "restaurants", restaurant.uid));
          if (restaurantDoc.exists()) {
            const restaurantData = restaurantDoc.data();
            setCategories(restaurantData?.categories || []);
          }
        } catch (error) {
          console.error('Error fetching categories:', error);
          Alert.alert('Error', 'Failed to fetch categories');
        }
      }
    };

    fetchCategories();
  }, [restaurant?.uid]);

  return (
    <Modal
      isVisible={visible}
      onSwipeComplete={onClose}
      swipeDirection="down"
      style={styles.modal}
      backdropOpacity={0.5}
      onModalHide={() => setIsAddingCategory(false)}
      onBackdropPress={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.container}
      >
        <View style={styles.modalContent}>
          <CustomText style={styles.title}>Add New Dish</CustomText>

          <TextInput
            style={styles.input}
            placeholder="Dish Name"
            placeholderTextColor="black"
            value={dishName}
            onChangeText={setDishName}
          />
          {
            !isAddingCategory ? <View style={styles.pickerContainer}>
              <Picker
                selectedValue={category}
                onValueChange={(itemValue: string) => {
                  if(itemValue === "addCategori") {
                    setIsAddingCategory(true)
                  } else {
                    setCategory(itemValue)
                    setIsAddingCategory(false)
                  }
                }}
                style={styles.picker}
                placeholder='Select Category'
              >
                <Picker.Item label="Select Category" value="" />
                {
                  categories.map((categorie: string) => {
                    return <Picker.Item key={categorie} label={categorie.toUpperCase()} value={categorie} />
                  })
                }
                <Picker.Item label="Add categori +" value="addCategori" />
                {/* Add more categories as needed */}
              </Picker>
            </View> : <TextInput
              style={styles.input}
              placeholder="Category"
              placeholderTextColor="black"
              value={newCategory}
              onChangeText={setNewCategory}
              multiline
            />
          }
          <TextInput
            style={styles.input}
            placeholder="Short Description"
            placeholderTextColor="black"
            value={description}
            onChangeText={setDescription}
            multiline
          />

          <TextInput
            style={styles.input}
            placeholder="Price"
            placeholderTextColor="black"
            value={price}
            onChangeText={setPrice}
            keyboardType="numeric"
          />

          <View style={styles.toggleContainer}>
            <TouchableOpacity
              style={[styles.toggleButton, !isVeg ? styles.toggleActive : null]}
              onPress={() => setIsVeg(false)}
            >
              <CustomText style={[styles.toggleText, !isVeg ? styles.toggleTextActive : null]}>Non-Veg</CustomText>
              {!isVeg && <View style={styles.toggleDotNonVeg} />}
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.toggleButton, isVeg ? styles.toggleActive : null]}
              onPress={() => setIsVeg(true)}
            >
              <CustomText style={[styles.toggleText, isVeg ? styles.toggleTextActive : null]}>Veg</CustomText>
              {isVeg && <View style={styles.toggleDotVeg} />}
            </TouchableOpacity>
          </View>

          <TouchableOpacity onPress={pickDishPic} style={styles.uploadButton}>
            <CustomText style={styles.uploadText}>Upload Image</CustomText>
          </TouchableOpacity>

          {
            dishPic && <Image source={{ uri: dishPic }} style={styles.image} />
          }

          <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
            <CustomText style={styles.saveButtonText}>Save</CustomText>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modal: {
    justifyContent: 'flex-end',
    margin: 0,
  },
  container: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    minHeight: '50%',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    padding: 10,
    marginBottom: 15,
    fontSize: 16,
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 5,
    marginBottom: 15,
    maxHeight: 45,
    overflow: 'hidden',
    justifyContent: 'center'
  },
  picker: {
    width: '100%',
    color: "black",
  },
  toggleContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    marginBottom: 15,
  },
  toggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 5,
    marginRight: 20,
  },
  toggleActive: {
    backgroundColor: '#f0f0f0',
    borderRadius: 5,
  },
  toggleText: {
    fontSize: 16,
    color: '#666',
  },
  toggleTextActive: {
    color: '#000',
    fontWeight: 'bold',
  },
  toggleDotNonVeg: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'red',
    marginLeft: 5,
  },
  toggleDotVeg: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'green',
    marginLeft: 5,
  },
  uploadButton: {
    backgroundColor: '#ddd',
    padding: 15,
    borderRadius: 5,
    alignItems: 'center',
    marginBottom: 15,
  },
  image: {
    width: '90%',
    height:250,
    margin: 'auto'
  },
  uploadText: {
    fontSize: 16,
    color: '#666',
  },
  saveButton: {
    backgroundColor: '#f0a500',
    padding: 15,
    borderRadius: 5,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: 'bold',
  },
});

export default AddDishModal;