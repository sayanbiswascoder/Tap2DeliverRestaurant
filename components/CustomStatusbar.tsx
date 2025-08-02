import { Colors } from '@/constants/Colors'
import { useTheme } from '@/context/ThemeProvider'
import React from 'react'
import { StatusBar, View } from 'react-native'

const CustomStatusbar = () => {
    const { theme } = useTheme()
  return (
    <>
        <View style={{ height: StatusBar.currentHeight, backgroundColor: Colors[theme].primary }} />
        <StatusBar barStyle={theme === "dark" ? "dark-content" : "light-content"} translucent={true} />
    </>
  )
}

export default CustomStatusbar;
