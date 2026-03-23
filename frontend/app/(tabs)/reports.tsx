import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PieChart } from 'react-native-gifted-charts';
import { apiGet, apiDelete } from '../../utils/api';

interface Stats {
  total_spent: number;
  transaction_count: number;
  highest_category: string | null;
  highest_category_amount: number;
  highest_day: string | null;
  highest_day_amount: number;
  by_category: { [key: string]: number };
  by_spenton: { [key: string]: number };
  by_day: { [key: string]: number };
}

interface Expense {
  expense_id: string;
  date: string;
  amount: number;
  category: string;
  spent_on: string;
  notes?: string;
}

const COLORS = [
  '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
  '#f43f5e', '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1',
];

export default function ReportsScreen() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 10;

  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

  const loadData = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      const [statsData, expensesData, settingsData] = await Promise.all([
        apiGet('/expenses/stats'),
        apiGet('/expenses'),
        apiGet('/settings'),
      ]);
      setStats(statsData);
      setExpenses(expensesData || []);
      setCurrencySymbol(settingsData.currency_symbol || '$');
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(false);
  }, [loadData]);

  const handleDeletePress = (expense: Expense) => {
    setSelectedExpense(expense);
    setDeleteConfirmStep(1);
    setDeleteModalVisible(true);
  };

  const handleDeleteConfirm = async () => {
    if (deleteConfirmStep === 1) {
      setDeleteConfirmStep(2);
      return;
    }

    if (selectedExpense) {
      try {
        await apiDelete(`/expenses/${selectedExpense.expense_id}`);
        setDeleteModalVisible(false);
        setDeleteConfirmStep(0);
        setSelectedExpense(null);
        await loadData();
      } catch (error) {
        Alert.alert('Error', 'Failed to delete expense');
      }
    }
  };

  const createPieData = (data: { [key: string]: number }) => {
    const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
    return entries.map(([name, value], index) => ({
      value,
      color: COLORS[index % COLORS.length],
      text: name,
    }));
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString();
  };

  const paginatedExpenses = expenses.slice(page * pageSize, (page + 1) * pageSize);
  const totalPages = Math.ceil(expenses.length / pageSize);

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
      <ScrollView 
        style={styles.scrollView} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#6366f1']}
            tintColor="#6366f1"
          />
        }
      >
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.header}>Reports</Text>
            <Text style={styles.subHeader}>Current Month</Text>
          </View>
          <TouchableOpacity style={styles.refreshButton} onPress={handleRefresh}>
            <Ionicons name="refresh" size={24} color="#6366f1" />
          </TouchableOpacity>
        </View>

        {/* Summary Cards */}
        <View style={styles.cardsContainer}>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Total Spent</Text>
            <Text style={styles.cardValue}>
              {currencySymbol}{stats?.total_spent.toFixed(2) || '0.00'}
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Transactions</Text>
            <Text style={styles.cardValue}>{stats?.transaction_count || 0}</Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Top Category</Text>
            <Text style={styles.cardValue} numberOfLines={1}>
              {stats?.highest_category || 'N/A'}
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Peak Day</Text>
            <Text style={styles.cardValue} numberOfLines={1}>
              {stats?.highest_day ? new Date(stats.highest_day).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'N/A'}
            </Text>
          </View>
        </View>

        {/* Charts */}
        {stats && Object.keys(stats.by_category).length > 0 && (
          <View style={styles.chartSection}>
            <Text style={styles.chartTitle}>Spending by Category</Text>
            <View style={styles.chartContainer}>
              <PieChart
                data={createPieData(stats.by_category)}
                radius={80}
                innerRadius={50}
                innerCircleColor="#0f0f0f"
                centerLabelComponent={() => (
                  <Text style={styles.chartCenterText}>
                    {currencySymbol}{stats.total_spent.toFixed(0)}
                  </Text>
                )}
              />
              <View style={styles.legendContainer}>
                {createPieData(stats.by_category).slice(0, 5).map((item, index) => (
                  <View key={index} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                    <Text style={styles.legendText} numberOfLines={1}>
                      {item.text}: {currencySymbol}{item.value.toFixed(0)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {stats && Object.keys(stats.by_spenton).length > 0 && (
          <View style={styles.chartSection}>
            <Text style={styles.chartTitle}>Spending by Vendor</Text>
            <View style={styles.chartContainer}>
              <PieChart
                data={createPieData(stats.by_spenton)}
                radius={80}
                innerRadius={50}
                innerCircleColor="#0f0f0f"
              />
              <View style={styles.legendContainer}>
                {createPieData(stats.by_spenton).slice(0, 5).map((item, index) => (
                  <View key={index} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                    <Text style={styles.legendText} numberOfLines={1}>
                      {item.text}: {currencySymbol}{item.value.toFixed(0)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {stats && Object.keys(stats.by_day).length > 0 && (
          <View style={styles.chartSection}>
            <Text style={styles.chartTitle}>Daily Spending</Text>
            <View style={styles.chartContainer}>
              <PieChart
                data={createPieData(stats.by_day)}
                radius={80}
                innerRadius={50}
                innerCircleColor="#0f0f0f"
              />
              <View style={styles.legendContainer}>
                {createPieData(stats.by_day).slice(0, 5).map((item, index) => (
                  <View key={index} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                    <Text style={styles.legendText} numberOfLines={1}>
                      {new Date(item.text).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: {currencySymbol}{item.value.toFixed(0)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Expense Table */}
        <View style={styles.tableSection}>
          <Text style={styles.chartTitle}>All Expenses</Text>
          
          {expenses.length === 0 ? (
            <Text style={styles.emptyText}>No expenses recorded</Text>
          ) : (
            <>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>Date</Text>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>Category</Text>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>Vendor</Text>
                <Text style={[styles.tableHeaderText, { width: 80 }]}>Amount</Text>
                <Text style={[styles.tableHeaderText, { width: 40 }]}></Text>
              </View>
              
              {paginatedExpenses.map((expense) => (
                <View key={expense.expense_id} style={styles.tableRow}>
                  <Text style={[styles.tableCell, { flex: 1 }]} numberOfLines={1}>
                    {formatDate(expense.date)}
                  </Text>
                  <Text style={[styles.tableCell, { flex: 1 }]} numberOfLines={1}>
                    {expense.category}
                  </Text>
                  <Text style={[styles.tableCell, { flex: 1 }]} numberOfLines={1}>
                    {expense.spent_on}
                  </Text>
                  <Text style={[styles.tableCellAmount, { width: 80 }]}>
                    {currencySymbol}{expense.amount.toFixed(2)}
                  </Text>
                  <TouchableOpacity
                    style={{ width: 40, alignItems: 'center' }}
                    onPress={() => handleDeletePress(expense)}
                  >
                    <Ionicons name="trash-outline" size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              ))}

              {/* Pagination */}
              {totalPages > 1 && (
                <View style={styles.pagination}>
                  <TouchableOpacity
                    style={[styles.pageButton, page === 0 && styles.pageButtonDisabled]}
                    onPress={() => setPage(Math.max(0, page - 1))}
                    disabled={page === 0}
                  >
                    <Ionicons name="chevron-back" size={20} color={page === 0 ? '#6b7280' : '#fff'} />
                  </TouchableOpacity>
                  <Text style={styles.pageText}>
                    {page + 1} / {totalPages}
                  </Text>
                  <TouchableOpacity
                    style={[styles.pageButton, page >= totalPages - 1 && styles.pageButtonDisabled]}
                    onPress={() => setPage(Math.min(totalPages - 1, page + 1))}
                    disabled={page >= totalPages - 1}
                  >
                    <Ionicons name="chevron-forward" size={20} color={page >= totalPages - 1 ? '#6b7280' : '#fff'} />
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Delete Confirmation Modal */}
      <Modal visible={deleteModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons
              name={deleteConfirmStep === 1 ? 'warning' : 'alert-circle'}
              size={48}
              color="#ef4444"
            />
            <Text style={styles.modalTitle}>
              {deleteConfirmStep === 1 ? 'Delete Expense?' : 'Are you sure?'}
            </Text>
            <Text style={styles.modalText}>
              {deleteConfirmStep === 1
                ? `This will delete ${currencySymbol}${selectedExpense?.amount.toFixed(2)} from ${selectedExpense?.category}`
                : 'This action cannot be undone.'}
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setDeleteModalVisible(false);
                  setDeleteConfirmStep(0);
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.modalDeleteButton}
                onPress={handleDeleteConfirm}
              >
                <Text style={styles.modalDeleteText}>
                  {deleteConfirmStep === 1 ? 'Continue' : 'Delete'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginTop: 16,
    marginBottom: 24,
  },
  header: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  subHeader: {
    fontSize: 14,
    color: '#6b7280',
  },
  refreshButton: {
    padding: 12,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderRadius: 12,
  },
  cardsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  card: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
  },
  cardLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  cardValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  chartSection: {
    marginBottom: 24,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
  },
  chartCenterText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  legendContainer: {
    flex: 1,
    marginLeft: 20,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  legendText: {
    color: '#d1d5db',
    fontSize: 12,
    flex: 1,
  },
  tableSection: {
    marginBottom: 24,
  },
  emptyText: {
    color: '#6b7280',
    fontSize: 14,
    textAlign: 'center',
    padding: 24,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1a1a2e',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
  },
  tableHeaderText: {
    color: '#9ca3af',
    fontSize: 12,
    fontWeight: '600',
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  tableCell: {
    color: '#d1d5db',
    fontSize: 13,
  },
  tableCellAmount: {
    color: '#6366f1',
    fontSize: 13,
    fontWeight: '600',
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
    gap: 16,
  },
  pageButton: {
    padding: 8,
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
  },
  pageButtonDisabled: {
    opacity: 0.5,
  },
  pageText: {
    color: '#fff',
    fontSize: 14,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    padding: 32,
    borderRadius: 20,
    alignItems: 'center',
    width: '80%',
    maxWidth: 320,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  modalText: {
    color: '#9ca3af',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: '#2a2a2a',
  },
  modalCancelText: {
    color: '#fff',
    fontSize: 16,
  },
  modalDeleteButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: '#ef4444',
  },
  modalDeleteText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
