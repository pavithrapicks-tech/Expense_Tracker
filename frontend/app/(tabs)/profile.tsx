import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiGet } from '../../utils/api';

interface ProfileStats {
  total_expenses: number;
  total_spent: number;
  most_used_category: string | null;
  most_frequent_spenton: string | null;
}

export default function ProfileScreen() {
  const [stats, setStats] = useState<ProfileStats | null>(null);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [statsData, settingsData] = await Promise.all([
        apiGet('/expenses/profile-stats'),
        apiGet('/settings'),
      ]);
      setStats(statsData);
      setCurrencySymbol(settingsData.currency_symbol || '$');
    } catch (error) {
      console.error('Error loading profile data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        <Text style={styles.header}>My Profile</Text>

        {/* Profile Card */}
        <View style={styles.profileCard}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatarPlaceholder}>
              <Ionicons name="wallet" size={48} color="#6366f1" />
            </View>
          </View>
          <Text style={styles.userName}>DailySpend</Text>
          <Text style={styles.userSubtitle}>Expense Tracker</Text>
        </View>

        {/* Stats Section */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Your Statistics</Text>
          
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Ionicons name="receipt" size={28} color="#6366f1" />
              <Text style={styles.statValue}>{stats?.total_expenses || 0}</Text>
              <Text style={styles.statLabel}>Total Expenses</Text>
            </View>
            
            <View style={styles.statCard}>
              <Ionicons name="cash" size={28} color="#22c55e" />
              <Text style={styles.statValue}>
                {currencySymbol}{(stats?.total_spent || 0).toFixed(0)}
              </Text>
              <Text style={styles.statLabel}>Total Spent</Text>
            </View>
            
            <View style={styles.statCard}>
              <Ionicons name="pricetag" size={28} color="#f59e0b" />
              <Text style={styles.statValue} numberOfLines={1}>
                {stats?.most_used_category || 'N/A'}
              </Text>
              <Text style={styles.statLabel}>Top Category</Text>
            </View>
            
            <View style={styles.statCard}>
              <Ionicons name="storefront" size={28} color="#ec4899" />
              <Text style={styles.statValue} numberOfLines={1}>
                {stats?.most_frequent_spenton || 'N/A'}
              </Text>
              <Text style={styles.statLabel}>Top Vendor</Text>
            </View>
          </View>
        </View>

        {/* App Info Section */}
        <View style={styles.infoSection}>
          <Text style={styles.sectionTitle}>About</Text>
          
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Ionicons name="information-circle" size={24} color="#6b7280" />
              <View style={styles.infoRowContent}>
                <Text style={styles.infoLabel}>App Version</Text>
                <Text style={styles.infoValue}>1.0.0</Text>
              </View>
            </View>
            
            <View style={styles.infoRow}>
              <Ionicons name="code-slash" size={24} color="#6b7280" />
              <View style={styles.infoRowContent}>
                <Text style={styles.infoLabel}>Built With</Text>
                <Text style={styles.infoValue}>Expo + FastAPI</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
    paddingHorizontal: 16,
  },
  header: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    marginTop: 16,
    marginBottom: 24,
  },
  profileCard: {
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 20,
    padding: 24,
    marginBottom: 24,
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#6366f1',
  },
  userName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  userSubtitle: {
    fontSize: 14,
    color: '#6b7280',
  },
  statsSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
    marginTop: 8,
    marginBottom: 4,
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#6b7280',
    textAlign: 'center',
  },
  infoSection: {
    marginBottom: 24,
  },
  infoCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  infoRowContent: {
    marginLeft: 12,
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 14,
    color: '#fff',
  },
});
