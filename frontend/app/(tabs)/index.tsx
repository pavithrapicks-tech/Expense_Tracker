import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Platform,
  KeyboardAvoidingView,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import { apiGet, apiPost } from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';
import * as XLSX from 'xlsx';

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

export default function AddExpenseScreen() {
  const { isAuthenticated } = useAuth();
  const [todayTotal, setTodayTotal] = useState(0);
  const [recentExpenses, setRecentExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [spentOns, setSpentOns] = useState<SpentOn[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form state
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [spentOn, setSpentOn] = useState('');
  const [notes, setNotes] = useState('');
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [showSpentOnDropdown, setShowSpentOnDropdown] = useState(false);

  // Import state
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number } | null>(null);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      setLoading(true);
      const [todayData, recentData, categoriesData, spentOnData, settingsData] = await Promise.all([
        apiGet('/expenses/today-total'),
        apiGet('/expenses/recent?limit=5'),
        apiGet('/categories'),
        apiGet('/spenton'),
        apiGet('/settings'),
      ]);
      setTodayTotal(todayData.total || 0);
      setRecentExpenses(recentData || []);
      setCategories(categoriesData || []);
      setSpentOns(spentOnData || []);
      setCurrencySymbol(settingsData.currency_symbol || '$');
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert('Error', 'Please enter a valid amount');
      return;
    }
    if (!category.trim()) {
      Alert.alert('Error', 'Please select or enter a category');
      return;
    }
    if (!spentOn.trim()) {
      Alert.alert('Error', 'Please select or enter where you spent');
      return;
    }

    try {
      setSubmitting(true);
      await apiPost('/expenses', {
        date: date.toISOString(),
        amount: parseFloat(amount),
        category: category.trim(),
        spent_on: spentOn.trim(),
        notes: notes.trim(),
      });

      // Reset form
      setAmount('');
      setCategory('');
      setSpentOn('');
      setNotes('');
      setDate(new Date());

      // Reload data
      await loadData();
      Alert.alert('Success', 'Expense added successfully!');
    } catch (error) {
      console.error('Error adding expense:', error);
      Alert.alert('Error', 'Failed to add expense');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportXLSX = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      setImportLoading(true);
      const file = result.assets[0];
      
      // Read file content
      const fileContent = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Parse XLSX
      const workbook = XLSX.read(fileContent, { type: 'base64' });
      const sheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[sheetName];
      const data = XLSX.utils.sheet_to_json(worksheet);

      // Process rows
      const expenses: any[] = [];
      let skipped = 0;

      for (const row of data as any[]) {
        // Handle case-insensitive column names
        const dateVal = row['date'] || row['Date'] || row['DATE'];
        const categoryVal = row['category'] || row['Category'] || row['CATEGORY'];
        const spentOnVal = row['spent on'] || row['Spent On'] || row['SPENT ON'] || row['spent_on'] || row['SpentOn'];
        const amountVal = row['amount'] || row['Amount'] || row['AMOUNT'];

        if (!dateVal || !categoryVal || !spentOnVal || !amountVal) {
          skipped++;
          continue;
        }

        const parsedAmount = parseFloat(amountVal);
        if (isNaN(parsedAmount) || parsedAmount <= 0) {
          skipped++;
          continue;
        }

        // Parse date
        let parsedDate: Date;
        if (typeof dateVal === 'number') {
          // Excel serial date
          parsedDate = new Date((dateVal - 25569) * 86400 * 1000);
        } else {
          parsedDate = new Date(dateVal);
        }

        if (isNaN(parsedDate.getTime())) {
          skipped++;
          continue;
        }

        expenses.push({
          date: parsedDate.toISOString(),
          amount: parsedAmount,
          category: String(categoryVal).trim(),
          spent_on: String(spentOnVal).trim(),
          notes: '',
        });
      }

      if (expenses.length > 0) {
        await apiPost('/expenses/batch', { expenses });
      }

      setImportResult({ imported: expenses.length, skipped });
      await loadData();
    } catch (error) {
      console.error('Import error:', error);
      Alert.alert('Error', 'Failed to import file');
    } finally {
      setImportLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(category.toLowerCase())
  );

  const filteredSpentOns = spentOns.filter(s =>
    s.name.toLowerCase().includes(spentOn.toLowerCase())
  );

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
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          <Text style={styles.header}>Add Expense</Text>

          {/* Today's Total Card */}
          <View style={styles.totalCard}>
            <Text style={styles.totalLabel}>Today's Spending</Text>
            <Text style={styles.totalAmount}>
              {currencySymbol}{todayTotal.toFixed(2)}
            </Text>
          </View>

          {/* Recent Activity */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Recent Activity</Text>
            {recentExpenses.length === 0 ? (
              <Text style={styles.emptyText}>No recent expenses</Text>
            ) : (
              recentExpenses.map((expense) => (
                <View key={expense.expense_id} style={styles.recentItem}>
                  <View style={styles.recentInfo}>
                    <Text style={styles.recentCategory}>{expense.category}</Text>
                    <Text style={styles.recentDate}>{formatDate(expense.date)}</Text>
                  </View>
                  <Text style={styles.recentAmount}>
                    {currencySymbol}{expense.amount.toFixed(2)}
                  </Text>
                </View>
              ))
            )}
          </View>

          {/* Expense Form */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>New Expense</Text>

            {/* Date & Time */}
            <View style={styles.row}>
              <TouchableOpacity
                style={[styles.input, styles.halfInput]}
                onPress={() => setShowDatePicker(true)}
              >
                <Ionicons name="calendar" size={20} color="#6366f1" />
                <Text style={styles.inputText}>{date.toLocaleDateString()}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.input, styles.halfInput]}
                onPress={() => setShowTimePicker(true)}
              >
                <Ionicons name="time" size={20} color="#6366f1" />
                <Text style={styles.inputText}>
                  {date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </TouchableOpacity>
            </View>

            {showDatePicker && (
              <DateTimePicker
                value={date}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(e, selectedDate) => {
                  setShowDatePicker(Platform.OS === 'ios');
                  if (selectedDate) setDate(selectedDate);
                }}
              />
            )}
            {showTimePicker && (
              <DateTimePicker
                value={date}
                mode="time"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(e, selectedDate) => {
                  setShowTimePicker(Platform.OS === 'ios');
                  if (selectedDate) setDate(selectedDate);
                }}
              />
            )}

            {/* Amount */}
            <View style={styles.inputWrapper}>
              <Text style={styles.currencyPrefix}>{currencySymbol}</Text>
              <TextInput
                style={[styles.input, styles.amountInput]}
                placeholder="Amount"
                placeholderTextColor="#6b7280"
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />
            </View>

            {/* Category */}
            <View style={styles.dropdownContainer}>
              <TextInput
                style={styles.input}
                placeholder="Category"
                placeholderTextColor="#6b7280"
                value={category}
                onChangeText={(text) => {
                  setCategory(text);
                  setShowCategoryDropdown(true);
                }}
                onFocus={() => setShowCategoryDropdown(true)}
                onBlur={() => setTimeout(() => setShowCategoryDropdown(false), 200)}
              />
              {showCategoryDropdown && filteredCategories.length > 0 && (
                <View style={styles.dropdown}>
                  <ScrollView nestedScrollEnabled style={{ maxHeight: 150 }}>
                    {filteredCategories.map((cat) => (
                      <TouchableOpacity
                        key={cat.category_id}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setCategory(cat.name);
                          setShowCategoryDropdown(false);
                        }}
                      >
                        <Text style={styles.dropdownText}>{cat.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* Spent On */}
            <View style={styles.dropdownContainer}>
              <TextInput
                style={styles.input}
                placeholder="Where did you spend? (e.g. McDonald's, Amazon)"
                placeholderTextColor="#6b7280"
                value={spentOn}
                onChangeText={(text) => {
                  setSpentOn(text);
                  setShowSpentOnDropdown(true);
                }}
                onFocus={() => setShowSpentOnDropdown(true)}
                onBlur={() => setTimeout(() => setShowSpentOnDropdown(false), 200)}
              />
              {showSpentOnDropdown && filteredSpentOns.length > 0 && (
                <View style={styles.dropdown}>
                  <ScrollView nestedScrollEnabled style={{ maxHeight: 150 }}>
                    {filteredSpentOns.map((sp) => (
                      <TouchableOpacity
                        key={sp.spenton_id}
                        style={styles.dropdownItem}
                        onPress={() => {
                          setSpentOn(sp.name);
                          setShowSpentOnDropdown(false);
                        }}
                      >
                        <Text style={styles.dropdownText}>{sp.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>

            {/* Notes */}
            <TextInput
              style={[styles.input, styles.notesInput]}
              placeholder="Notes (optional)"
              placeholderTextColor="#6b7280"
              value={notes}
              onChangeText={setNotes}
              multiline
            />

            {/* Submit Button */}
            <TouchableOpacity
              style={[styles.submitButton, submitting && styles.disabledButton]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="add-circle" size={24} color="#fff" />
                  <Text style={styles.submitButtonText}>Add Expense</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Import Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Import from Excel</Text>
            <TouchableOpacity
              style={[styles.importButton, importLoading && styles.disabledButton]}
              onPress={handleImportXLSX}
              disabled={importLoading}
            >
              {importLoading ? (
                <ActivityIndicator color="#6366f1" />
              ) : (
                <>
                  <Ionicons name="document" size={24} color="#6366f1" />
                  <Text style={styles.importButtonText}>Import XLSX File</Text>
                </>
              )}
            </TouchableOpacity>
            <Text style={styles.importHint}>
              Expected columns: date, category, spent on, amount
            </Text>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Import Result Modal */}
      <Modal visible={importResult !== null} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons name="checkmark-circle" size={48} color="#10b981" />
            <Text style={styles.modalTitle}>Import Complete</Text>
            <Text style={styles.modalText}>
              {importResult?.imported} expenses imported
            </Text>
            <Text style={styles.modalText}>
              {importResult?.skipped} rows skipped
            </Text>
            <TouchableOpacity
              style={styles.modalButton}
              onPress={() => setImportResult(null)}
            >
              <Text style={styles.modalButtonText}>OK</Text>
            </TouchableOpacity>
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
  header: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    marginTop: 16,
    marginBottom: 24,
  },
  totalCard: {
    backgroundColor: '#1a1a2e',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  totalLabel: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 8,
  },
  totalAmount: {
    fontSize: 36,
    fontWeight: '700',
    color: '#6366f1',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  emptyText: {
    color: '#6b7280',
    fontSize: 14,
    textAlign: 'center',
    padding: 16,
  },
  recentItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  recentInfo: {
    flex: 1,
  },
  recentCategory: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '500',
  },
  recentDate: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 4,
  },
  recentAmount: {
    color: '#6366f1',
    fontSize: 18,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  halfInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    color: '#fff',
    fontSize: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  inputText: {
    color: '#fff',
    fontSize: 16,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  currencyPrefix: {
    color: '#6366f1',
    fontSize: 20,
    fontWeight: '600',
    paddingLeft: 16,
  },
  amountInput: {
    flex: 1,
    marginBottom: 0,
    borderWidth: 0,
  },
  dropdownContainer: {
    position: 'relative',
    zIndex: 1,
  },
  dropdown: {
    position: 'absolute',
    top: 58,
    left: 0,
    right: 0,
    backgroundColor: '#2a2a2a',
    borderRadius: 12,
    maxHeight: 150,
    zIndex: 100,
    elevation: 5,
  },
  dropdownItem: {
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#3a3a3a',
  },
  dropdownText: {
    color: '#fff',
    fontSize: 16,
  },
  notesInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6366f1',
    padding: 16,
    borderRadius: 12,
    marginTop: 8,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },
  importButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#6366f1',
    borderStyle: 'dashed',
  },
  importButtonText: {
    color: '#6366f1',
    fontSize: 16,
    fontWeight: '600',
  },
  importHint: {
    color: '#6b7280',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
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
    fontSize: 16,
    marginBottom: 4,
  },
  modalButton: {
    backgroundColor: '#6366f1',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    marginTop: 20,
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
