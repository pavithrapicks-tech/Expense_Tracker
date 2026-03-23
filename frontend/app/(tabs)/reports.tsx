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
  TextInput,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { PieChart } from 'react-native-gifted-charts';
import { apiGet, apiDelete, apiPut } from '../../utils/api';
import CalendarPicker from '../../components/CalendarPicker';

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

interface Category {
  category_id: string;
  name: string;
}

interface SpentOn {
  spenton_id: string;
  name: string;
}

const COLORS = [
  '#6366f1', '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
  '#f43f5e', '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1',
];

export default function ReportsScreen() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [spentOns, setSpentOns] = useState<SpentOn[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const pageSize = 10;
  
  // Month/Year selector
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showAllTime, setShowAllTime] = useState(false);

  // Delete modal
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

  // Edit modal
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editExpense, setEditExpense] = useState<Expense | null>(null);
  const [editDate, setEditDate] = useState(new Date());
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editSpentOn, setEditSpentOn] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showSpentOnModal, setShowSpentOnModal] = useState(false);

  const loadData = useCallback(async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      
      // Calculate month range
      let statsUrl = '/expenses/stats';
      let expensesUrl = '/expenses';
      
      if (!showAllTime) {
        const year = selectedDate.getFullYear();
        const month = selectedDate.getMonth();
        const startDate = new Date(year, month, 1);
        const endDate = new Date(year, month + 1, 0, 23, 59, 59);
        
        statsUrl = `/expenses/stats?start_date=${startDate.toISOString()}&end_date=${endDate.toISOString()}`;
        expensesUrl = `/expenses?start_date=${startDate.toISOString()}&end_date=${endDate.toISOString()}`;
      } else {
        statsUrl = '/expenses/stats?all_time=true';
      }
      
      const [statsData, expensesData, settingsData, categoriesData, spentOnData] = await Promise.all([
        apiGet(statsUrl),
        apiGet(expensesUrl),
        apiGet('/settings'),
        apiGet('/categories'),
        apiGet('/spenton'),
      ]);
      setStats(statsData);
      setExpenses(expensesData || []);
      setCurrencySymbol(settingsData.currency_symbol || '$');
      setCategories(categoriesData || []);
      setSpentOns(spentOnData || []);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate, showAllTime]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Reload categories and vendors when tab comes into focus
  useFocusEffect(
    useCallback(() => {
      const refreshData = async () => {
        try {
          const [categoriesData, spentOnData] = await Promise.all([
            apiGet('/categories'),
            apiGet('/spenton'),
          ]);
          setCategories(categoriesData || []);
          setSpentOns(spentOnData || []);
        } catch (error) {
          console.error('Error refreshing data:', error);
        }
      };
      refreshData();
    }, [])
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(false);
  }, [loadData]);
  
  const handlePrevMonth = () => {
    const newDate = new Date(selectedDate);
    newDate.setMonth(newDate.getMonth() - 1);
    setSelectedDate(newDate);
  };
  
  const handleNextMonth = () => {
    const newDate = new Date(selectedDate);
    newDate.setMonth(newDate.getMonth() + 1);
    setSelectedDate(newDate);
  };
  
  const toggleAllTime = () => {
    setShowAllTime(!showAllTime);
  };
  
  const formatMonthYear = () => {
    if (showAllTime) return 'All Time';
    return selectedDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  };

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

  const handleEditPress = (expense: Expense) => {
    setEditExpense(expense);
    setEditDate(new Date(expense.date));
    setEditAmount(expense.amount.toString());
    setEditCategory(expense.category);
    setEditSpentOn(expense.spent_on);
    setEditNotes(expense.notes || '');
    setEditModalVisible(true);
  };

  const handleEditDateChange = (newDate: Date) => {
    setEditDate(newDate);
  };

  const handleSaveEdit = async () => {
    if (!editExpense) return;
    if (!editAmount || parseFloat(editAmount) <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    if (!editCategory.trim()) {
      Alert.alert('Error', 'Please select a category');
      return;
    }
    if (!editSpentOn.trim()) {
      Alert.alert('Error', 'Please select where you spent');
      return;
    }

    try {
      setSaving(true);
      await apiPut(`/expenses/${editExpense.expense_id}`, {
        date: editDate.toISOString(),
        amount: parseFloat(editAmount),
        category: editCategory.trim(),
        spent_on: editSpentOn.trim(),
        notes: editNotes.trim(),
      });
      setEditModalVisible(false);
      await loadData();
      Alert.alert('Success', 'Expense updated successfully!');
    } catch (error) {
      console.error('Error updating expense:', error);
      Alert.alert('Error', 'Failed to update expense');
    } finally {
      setSaving(false);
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

  // Calculate total from filtered expenses
  const totalAmount = expenses.reduce((sum, exp) => sum + exp.amount, 0);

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
            <Text style={styles.subHeader}>{formatMonthYear()}</Text>
          </View>
          <TouchableOpacity style={styles.refreshButton} onPress={handleRefresh}>
            <Ionicons name="refresh" size={24} color="#6366f1" />
          </TouchableOpacity>
        </View>

        {/* Month/Year Navigation */}
        <View style={styles.monthSelector}>
          <TouchableOpacity 
            style={styles.monthArrow} 
            onPress={handlePrevMonth}
            disabled={showAllTime}
          >
            <Ionicons name="chevron-back" size={24} color={showAllTime ? '#6b7280' : '#6366f1'} />
          </TouchableOpacity>
          
          <TouchableOpacity style={styles.allTimeToggle} onPress={toggleAllTime}>
            <Ionicons 
              name={showAllTime ? "infinite" : "calendar"} 
              size={20} 
              color="#6366f1" 
            />
            <Text style={styles.allTimeText}>
              {showAllTime ? 'All Time' : formatMonthYear()}
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.monthArrow} 
            onPress={handleNextMonth}
            disabled={showAllTime}
          >
            <Ionicons name="chevron-forward" size={24} color={showAllTime ? '#6b7280' : '#6366f1'} />
          </TouchableOpacity>
        </View>

        {/* Summary Cards */}
        <View style={styles.cardsContainer}>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Total Spent</Text>
            <Text style={styles.cardValue}>
              {currencySymbol}{totalAmount.toFixed(2)}
            </Text>
          </View>
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Transactions</Text>
            <Text style={styles.cardValue}>{expenses.length}</Text>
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
                    {currencySymbol}{totalAmount.toFixed(0)}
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

        {/* Expense Table */}
        <View style={styles.tableSection}>
          <Text style={styles.chartTitle}>
            {showAllTime ? 'All Expenses' : `${formatMonthYear()} Expenses`}
          </Text>
          
          {expenses.length === 0 ? (
            <Text style={styles.emptyText}>No expenses recorded</Text>
          ) : (
            <>
              <View style={styles.tableHeader}>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>Date</Text>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>Category</Text>
                <Text style={[styles.tableHeaderText, { flex: 1 }]}>Vendor</Text>
                <Text style={[styles.tableHeaderText, { width: 70 }]}>Amount</Text>
                <Text style={[styles.tableHeaderText, { width: 60 }]}>Actions</Text>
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
                  <Text style={[styles.tableCellAmount, { width: 70 }]}>
                    {currencySymbol}{expense.amount.toFixed(2)}
                  </Text>
                  <View style={styles.actionButtons}>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleEditPress(expense)}
                    >
                      <Ionicons name="pencil" size={16} color="#6366f1" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionBtn}
                      onPress={() => handleDeletePress(expense)}
                    >
                      <Ionicons name="trash" size={16} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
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

      {/* Edit Modal */}
      <Modal visible={editModalVisible} transparent animationType="slide">
        <Pressable style={styles.editModalOverlay} onPress={() => setEditModalVisible(false)}>
          <Pressable style={styles.editModalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.editModalHeader}>
              <Text style={styles.editModalTitle}>Edit Expense</Text>
              <TouchableOpacity onPress={() => setEditModalVisible(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {/* Date */}
              <CalendarPicker date={editDate} onDateChange={handleEditDateChange} label="Date" />

              {/* Amount */}
              <Text style={styles.editLabel}>Amount</Text>
              <View style={styles.amountWrapper}>
                <Text style={styles.currencyPrefix}>{currencySymbol}</Text>
                <TextInput
                  style={styles.amountInput}
                  value={editAmount}
                  onChangeText={setEditAmount}
                  keyboardType="numeric"
                  placeholder="0.00"
                  placeholderTextColor="#6b7280"
                />
              </View>

              {/* Category */}
              <Text style={styles.editLabel}>Category</Text>
              <TouchableOpacity
                style={styles.selectorButton}
                onPress={() => setShowCategoryModal(true)}
              >
                <Text style={editCategory ? styles.selectorText : styles.selectorPlaceholder}>
                  {editCategory || 'Select category'}
                </Text>
                <Ionicons name="chevron-down" size={20} color="#6b7280" />
              </TouchableOpacity>

              {/* Spent On */}
              <Text style={styles.editLabel}>Where did you spend?</Text>
              <TouchableOpacity
                style={styles.selectorButton}
                onPress={() => setShowSpentOnModal(true)}
              >
                <Text style={editSpentOn ? styles.selectorText : styles.selectorPlaceholder}>
                  {editSpentOn || 'Select vendor/place'}
                </Text>
                <Ionicons name="chevron-down" size={20} color="#6b7280" />
              </TouchableOpacity>

              {/* Notes */}
              <Text style={styles.editLabel}>Notes</Text>
              <TextInput
                style={styles.notesInput}
                value={editNotes}
                onChangeText={setEditNotes}
                placeholder="Add notes..."
                placeholderTextColor="#6b7280"
                multiline
              />

              <TouchableOpacity
                style={[styles.saveButton, saving && styles.disabledButton]}
                onPress={handleSaveEdit}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Category Selection Modal */}
      <Modal visible={showCategoryModal} transparent animationType="slide">
        <Pressable style={styles.editModalOverlay} onPress={() => setShowCategoryModal(false)}>
          <Pressable style={styles.selectionModalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.editModalHeader}>
              <Text style={styles.editModalTitle}>Select Category</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.selectionInput}
              placeholder="Type to add new..."
              placeholderTextColor="#6b7280"
              value={editCategory}
              onChangeText={setEditCategory}
            />
            <ScrollView style={styles.selectionList}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.category_id}
                  style={[
                    styles.selectionItem,
                    editCategory === cat.name && styles.selectionItemActive,
                  ]}
                  onPress={() => {
                    setEditCategory(cat.name);
                    setShowCategoryModal(false);
                  }}
                >
                  <Text style={[
                    styles.selectionItemText,
                    editCategory === cat.name && styles.selectionItemTextActive,
                  ]}>
                    {cat.name}
                  </Text>
                  {editCategory === cat.name && (
                    <Ionicons name="checkmark" size={20} color="#6366f1" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.selectionDoneButton}
              onPress={() => setShowCategoryModal(false)}
            >
              <Text style={styles.selectionDoneText}>Done</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Spent On Selection Modal */}
      <Modal visible={showSpentOnModal} transparent animationType="slide">
        <Pressable style={styles.editModalOverlay} onPress={() => setShowSpentOnModal(false)}>
          <Pressable style={styles.selectionModalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.editModalHeader}>
              <Text style={styles.editModalTitle}>Select Vendor</Text>
              <TouchableOpacity onPress={() => setShowSpentOnModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.selectionInput}
              placeholder="Type vendor name..."
              placeholderTextColor="#6b7280"
              value={editSpentOn}
              onChangeText={setEditSpentOn}
            />
            <ScrollView style={styles.selectionList}>
              {spentOns.length === 0 ? (
                <Text style={styles.emptyText}>No vendors yet</Text>
              ) : (
                spentOns.map((sp) => (
                  <TouchableOpacity
                    key={sp.spenton_id}
                    style={[
                      styles.selectionItem,
                      editSpentOn === sp.name && styles.selectionItemActive,
                    ]}
                    onPress={() => {
                      setEditSpentOn(sp.name);
                      setShowSpentOnModal(false);
                    }}
                  >
                    <Text style={[
                      styles.selectionItemText,
                      editSpentOn === sp.name && styles.selectionItemTextActive,
                    ]}>
                      {sp.name}
                    </Text>
                    {editSpentOn === sp.name && (
                      <Ionicons name="checkmark" size={20} color="#6366f1" />
                    )}
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.selectionDoneButton}
              onPress={() => setShowSpentOnModal(false)}
            >
              <Text style={styles.selectionDoneText}>Done</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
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
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 12,
    marginBottom: 24,
    gap: 16,
  },
  monthArrow: {
    padding: 8,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderRadius: 10,
  },
  allTimeToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  allTimeText: {
    color: '#6366f1',
    fontSize: 16,
    fontWeight: '600',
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
    fontSize: 11,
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
    fontSize: 12,
  },
  tableCellAmount: {
    color: '#6366f1',
    fontSize: 12,
    fontWeight: '600',
  },
  actionButtons: {
    flexDirection: 'row',
    width: 60,
    justifyContent: 'flex-end',
    gap: 4,
  },
  actionBtn: {
    padding: 6,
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
  editModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'flex-end',
  },
  editModalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '85%',
  },
  editModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  editModalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
  },
  editLabel: {
    color: '#9ca3af',
    fontSize: 14,
    marginBottom: 8,
    marginTop: 12,
  },
  datePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateArrow: {
    padding: 10,
    backgroundColor: '#2a2a2a',
    borderRadius: 8,
  },
  dateDisplay: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#2a2a2a',
    padding: 14,
    borderRadius: 10,
  },
  dateText: {
    color: '#fff',
    fontSize: 14,
  },
  amountWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
  },
  currencyPrefix: {
    color: '#6366f1',
    fontSize: 18,
    fontWeight: '600',
    paddingLeft: 14,
  },
  amountInput: {
    flex: 1,
    padding: 14,
    color: '#fff',
    fontSize: 16,
  },
  selectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
    padding: 14,
  },
  selectorText: {
    color: '#fff',
    fontSize: 14,
  },
  selectorPlaceholder: {
    color: '#6b7280',
    fontSize: 14,
  },
  notesInput: {
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
    padding: 14,
    color: '#fff',
    fontSize: 14,
    height: 80,
    textAlignVertical: 'top',
  },
  saveButton: {
    backgroundColor: '#6366f1',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 20,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },
  selectionModalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '60%',
  },
  selectionInput: {
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
    padding: 14,
    color: '#fff',
    fontSize: 14,
    marginBottom: 16,
  },
  selectionList: {
    maxHeight: 250,
  },
  selectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    backgroundColor: '#2a2a2a',
  },
  selectionItemActive: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  selectionItemText: {
    color: '#fff',
    fontSize: 14,
  },
  selectionItemTextActive: {
    color: '#6366f1',
    fontWeight: '600',
  },
  selectionDoneButton: {
    backgroundColor: '#6366f1',
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  selectionDoneText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
