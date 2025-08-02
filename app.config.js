export default () => ({
  "expo": {
    "name": "Tap2Deliver Restaurant",
    "slug": "Tap2Deliver Restaurant",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "tap2deliverrestaurant",
    "userInterfaceStyle": "automatic",
    "newArchEnabled": true,
    "ios": {
      "supportsTablet": true
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/icon.png",
        "backgroundColor": "#FFB627"
      },
      "edgeToEdgeEnabled": true,
      "package": "in.tap2deliver.restaurant",
      "googleServicesFile": "./google-services.json"
    },
    "web": {
      "bundler": "metro",
      "output": "static",
      "favicon": "./assets/images/icon.png"
    },
    "plugins": [
      "expo-router",
      [
        "expo-splash-screen",
        {
          "image": "./assets/images/icon.png",
          "imageWidth": 300,
          "resizeMode": "contain",
          "backgroundColor": "#FFB627"
        }
      ]
    ],
    "experiments": {
      "typedRoutes": true
    },
    "assets": ["./assets"],
    "notification": {
      "icon": "./assets/images/notification_icon.png",
      "color": "#FFB627"
    },
    "extra": {
      API_URI: process.env.API_URI,
      APPWRITE_PROJECT_ID: process.env.APPWRITE_PROJECT_ID,
      APPWRITE_BUCKET_ID: process.env.APPWRITE_BUCKET_ID
    }
  }
})
