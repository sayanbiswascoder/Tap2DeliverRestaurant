import CustomText from '@/components/CustomText';
import { Colors } from '@/constants/Colors';
import { useTheme } from '@/context/ThemeProvider';
import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';

const HelpSupport = () => {
  const { theme } = useTheme();

  return (
    <ScrollView style={[styles.container, { backgroundColor: Colors[theme].background }]}>
      <View style={styles.header}>
        <Ionicons name="help-circle-outline" size={48} color={Colors[theme].primary} />
        <CustomText style={[styles.title, { color: Colors[theme].primary }]}>
          Help & Support
        </CustomText>
        <CustomText style={[styles.subtitle, { color: Colors[theme].text2 }]}>
          We&apos;re here to help you! Find answers to common questions or contact our support team.
        </CustomText>
      </View>

      <View style={styles.section}>
        <CustomText style={[styles.sectionTitle, { color: Colors[theme].primary }]}>
          Frequently Asked Questions
        </CustomText>
        <View style={styles.faqItem}>
          <MaterialIcons name="question-answer" size={24} color={Colors[theme].primary} />
          <View style={styles.faqTextContainer}>
            <CustomText style={[styles.faqQuestion, { color: Colors[theme].text }]}>
              How do I update my profile?
            </CustomText>
            <CustomText style={[styles.faqAnswer, { color: Colors[theme].text2 }]}>
              Go to the Edit Profile section from the menu to update your information.
            </CustomText>
          </View>
        </View>
        <View style={styles.faqItem}>
          <MaterialIcons name="question-answer" size={24} color={Colors[theme].primary} />
          <View style={styles.faqTextContainer}>
            <CustomText style={[styles.faqQuestion, { color: Colors[theme].text }]}>
              How can I contact support?
            </CustomText>
            <CustomText style={[styles.faqAnswer, { color: Colors[theme].text2 }]}>
              Use the contact options below to reach out to our support team.
            </CustomText>
          </View>
        </View>
        {/* Add more FAQ items as needed */}
      </View>

      <View style={styles.section}>
        <CustomText style={[styles.sectionTitle, { color: Colors[theme].primary }]}>
          Contact Us
        </CustomText>
        <TouchableOpacity style={styles.contactCard}>
          <Ionicons name="mail-outline" size={28} color="#2196F3" />
          <View style={styles.contactTextContainer}>
            <CustomText style={styles.contactTitle}>Email Support</CustomText>
            <CustomText style={styles.contactSubtitle}>support@example.com</CustomText>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.contactCard}>
          <Ionicons name="call-outline" size={28} color="#4CAF50" />
          <View style={styles.contactTextContainer}>
            <CustomText style={styles.contactTitle}>Call Us</CustomText>
            <CustomText style={styles.contactSubtitle}>+91 12345 67890</CustomText>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.contactCard}>
          <Ionicons name="chatbubble-ellipses-outline" size={28} color="#FF9800" />
          <View style={styles.contactTextContainer}>
            <CustomText style={styles.contactTitle}>Live Chat</CustomText>
            <CustomText style={styles.contactSubtitle}>Chat with our support team</CustomText>
          </View>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

export default HelpSupport;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0,0,0,0.01)',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 8,
    color: '#888',
  },
  section: {
    marginTop: 24,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 16,
  },
  faqItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 18,
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 12,
  },
  faqTextContainer: {
    marginLeft: 12,
    flex: 1,
  },
  faqQuestion: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 2,
  },
  faqAnswer: {
    fontSize: 14,
    color: '#666',
  },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e3eafc',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  contactTextContainer: {
    marginLeft: 14,
  },
  contactTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#222',
  },
  contactSubtitle: {
    fontSize: 14,
    color: '#555',
    marginTop: 2,
  },
});
