import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  Modal,
  Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PieChart } from 'react-native-gifted-charts';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Print from 'expo-print';
import * as XLSX from 'xlsx';
import { apiGet } from '../../utils/api';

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
];

export default function SearchScreen() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [spentOns, setSpentOns] = useState<SpentOn[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<Expense[] | null>(null);

  // Filters
  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [endDate, setEndDate] = useState(new Date());
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSpentOns, setSelectedSpentOns] = useState<string[]>([]);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showSpentOnModal, setShowSpentOnModal] = useState(false);

  // Pagination
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const loadData = useCallback(async () => {
    try {
      const [categoriesData, spentOnData, settingsData] = await Promise.all([
        apiGet('/categories'),
        apiGet('/spenton'),
        apiGet('/settings'),
      ]);
      setCategories(categoriesData || []);
      setSpentOns(spentOnData || []);
      setCurrencySymbol(settingsData.currency_symbol || '$');
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSearch = async () => {
    try {
      setSearching(true);
      setPage(0);

      let url = `/expenses?start_date=${startDate.toISOString()}&end_date=${endDate.toISOString()}`;
      if (selectedCategories.length > 0) {
        url += `&category=${selectedCategories.join(',')}`;
      }
      if (selectedSpentOns.length > 0) {
        url += `&spent_on=${selectedSpentOns.join(',')}`;
      }

      const data = await apiGet(url);
      setResults(data || []);
    } catch (error) {
      console.error('Search error:', error);
    } finally {
      setSearching(false);
    }
  };

  const handleExportXLSX = async () => {
    if (!results || results.length === 0) return;

    try {
      const data = results.map((exp, index) => {
        const d = new Date(exp.date);
        return {
          '#': index + 1,
          'Year': d.getFullYear(),
          'Month': d.toLocaleString('default', { month: 'long' }),
          'Date': d.toLocaleDateString(),
          'Category': exp.category,
          'Spent On': exp.spent_on,
          'Amount': exp.amount,
        };
      });

      const ws = XLSX.utils.json_to_sheet(data);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
      const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });

      const fileName = `expenses_${new Date().toISOString().split('T')[0]}.xlsx`;
      const fileUri = FileSystem.documentDirectory + fileName;
      await FileSystem.writeAsStringAsync(fileUri, wbout, {
        encoding: FileSystem.EncodingType.Base64,
      });

      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        dialogTitle: 'Export Expenses',
      });
    } catch (error) {
      console.error('Export error:', error);
    }
  };

  const handleExportPDF = async () => {
    if (!results || results.length === 0) return;

    try {
      const total = results.reduce((sum, exp) => sum + exp.amount, 0);
      const rows = results.map((exp, index) => {
        const d = new Date(exp.date);
        return `
          <tr>
            <td>${index + 1}</td>
            <td>${d.getFullYear()}</td>
            <td>${d.toLocaleString('default', { month: 'short' })}</td>
            <td>${d.toLocaleDateString()}</td>
            <td>${exp.category}</td>
            <td>${exp.spent_on}</td>
            <td style="text-align:right">${currencySymbol}${exp.amount.toFixed(2)}</td>
          </tr>
        `;
      }).join('');

      const html = `
        <html>
          <head>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 20px; }
              h1 { color: #6366f1; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
              th { background-color: #6366f1; color: white; }
              .total { font-size: 18px; font-weight: bold; margin-top: 20px; }
            </style>
          </head>
          <body>
            <h1>Expense Report</h1>
            <p>Period: ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}</p>
            <p>Total Expenses: ${results.length} | Total Amount: ${currencySymbol}${total.toFixed(2)}</p>
            <table>
              <tr>
                <th>#</th>
                <th>Year</th>
                <th>Month</th>
                <th>Date</th>
                <th>Category</th>
                <th>Spent On</th>
                <th>Amount</th>
              </tr>
              ${rows}
            </table>
            <p class="total">Total: ${currencySymbol}${total.toFixed(2)}</p>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html });
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'Export Expenses PDF',
      });
    } catch (error) {
      console.error('PDF export error:', error);
    }
  };

  const toggleCategory = (name: string) => {
    setSelectedCategories(prev =>
      prev.includes(name)
        ? prev.filter(c => c !== name)
        : [...prev, name]
    );
  };

  const toggleSpentOn = (name: string) => {
    setSelectedSpentOns(prev =>
      prev.includes(name)
        ? prev.filter(s => s !== name)
        : [...prev, name]
    );
  };

  const handleStartDateChange = (days: number) => {
    const newDate = new Date(startDate);
    newDate.setDate(newDate.getDate() + days);
    setStartDate(newDate);
  };

  const handleEndDateChange = (days: number) => {
    const newDate = new Date(endDate);
    newDate.setDate(newDate.getDate() + days);
    setEndDate(newDate);
  };

  const createPieData = () => {
    if (!results) return [];
    const byCategory: { [key: string]: number } = {};
    results.forEach(exp => {
      byCategory[exp.category] = (byCategory[exp.category] || 0) + exp.amount;
    });
    return Object.entries(byCategory)
      .sort((a, b) => b[1] - a[1])
      .map(([name, value], index) => ({
        value,
        color: COLORS[index % COLORS.length],
        text: name,
      }));
  };

  const paginatedResults = results?.slice(page * pageSize, (page + 1) * pageSize) || [];
  const totalPages = results ? Math.ceil(results.length / pageSize) : 0;
  const totalAmount = results?.reduce((sum, exp) => sum + exp.amount, 0) || 0;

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
        <Text style={styles.header}>Search & Export</Text>

        {/* Filter Panel */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionTitle}>Filters</Text>

          {/* Start Date */}
          <Text style={styles.inputLabel}>Start Date</Text>
          <View style={styles.datePickerRow}>
            <TouchableOpacity style={styles.dateArrow} onPress={() => handleStartDateChange(-1)}>
              <Ionicons name="chevron-back" size={24} color="#6366f1" />
            </TouchableOpacity>
            <View style={styles.dateDisplay}>
              <Ionicons name="calendar" size={20} color="#6366f1" />
              <Text style={styles.dateText}>{startDate.toLocaleDateString()}</Text>
            </View>
            <TouchableOpacity style={styles.dateArrow} onPress={() => handleStartDateChange(1)}>
              <Ionicons name="chevron-forward" size={24} color="#6366f1" />
            </TouchableOpacity>
          </View>

          {/* End Date */}
          <Text style={styles.inputLabel}>End Date</Text>
          <View style={styles.datePickerRow}>
            <TouchableOpacity style={styles.dateArrow} onPress={() => handleEndDateChange(-1)}>
              <Ionicons name="chevron-back" size={24} color="#6366f1" />
            </TouchableOpacity>
            <View style={styles.dateDisplay}>
              <Ionicons name="calendar" size={20} color="#6366f1" />
              <Text style={styles.dateText}>{endDate.toLocaleDateString()}</Text>
            </View>
            <TouchableOpacity style={styles.dateArrow} onPress={() => handleEndDateChange(1)}>
              <Ionicons name="chevron-forward" size={24} color="#6366f1" />
            </TouchableOpacity>
          </View>

          {/* Category Filter */}
          <Text style={styles.inputLabel}>Categories</Text>
          <TouchableOpacity
            style={styles.selectorButton}
            onPress={() => setShowCategoryModal(true)}
          >
            <Text style={selectedCategories.length > 0 ? styles.selectorText : styles.selectorPlaceholder}>
              {selectedCategories.length === 0 ? 'All Categories' : `${selectedCategories.length} selected`}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#6b7280" />
          </TouchableOpacity>

          {/* Spent On Filter */}
          <Text style={styles.inputLabel}>Vendors</Text>
          <TouchableOpacity
            style={styles.selectorButton}
            onPress={() => setShowSpentOnModal(true)}
          >
            <Text style={selectedSpentOns.length > 0 ? styles.selectorText : styles.selectorPlaceholder}>
              {selectedSpentOns.length === 0 ? 'All Vendors' : `${selectedSpentOns.length} selected`}
            </Text>
            <Ionicons name="chevron-down" size={20} color="#6b7280" />
          </TouchableOpacity>

          {/* Search Button */}
          <TouchableOpacity
            style={[styles.searchButton, searching && styles.disabledButton]}
            onPress={handleSearch}
            disabled={searching}
          >
            {searching ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="search" size={20} color="#fff" />
                <Text style={styles.searchButtonText}>Search</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Results Section */}
        {results !== null && (
          <View style={styles.resultsSection}>
            <View style={styles.resultsSummary}>
              <Text style={styles.resultsCount}>{results.length} expenses found</Text>
              <Text style={styles.resultsTotal}>Total: {currencySymbol}{totalAmount.toFixed(2)}</Text>
            </View>

            {/* Pie Chart */}
            {results.length > 0 && (
              <View style={styles.chartContainer}>
                <PieChart
                  data={createPieData()}
                  radius={70}
                  innerRadius={45}
                  innerCircleColor="#1a1a1a"
                  centerLabelComponent={() => (
                    <Text style={styles.chartCenterText}>
                      {currencySymbol}{totalAmount.toFixed(0)}
                    </Text>
                  )}
                />
                <View style={styles.legendContainer}>
                  {createPieData().slice(0, 5).map((item, index) => (
                    <View key={index} style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: item.color }]} />
                      <Text style={styles.legendText} numberOfLines={1}>
                        {item.text}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Export Buttons */}
            <View style={styles.exportButtons}>
              <TouchableOpacity style={styles.exportButton} onPress={handleExportXLSX}>
                <Ionicons name="document-text" size={20} color="#22c55e" />
                <Text style={styles.exportButtonText}>Export XLSX</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.exportButton} onPress={handleExportPDF}>
                <Ionicons name="document" size={20} color="#ef4444" />
                <Text style={styles.exportButtonTextPDF}>Export PDF</Text>
              </TouchableOpacity>
            </View>

            {/* Results Table */}
            {results.length > 0 && (
              <>
                <View style={styles.tableHeader}>
                  <Text style={[styles.tableHeaderText, { width: 30 }]}>#</Text>
                  <Text style={[styles.tableHeaderText, { flex: 1 }]}>Date</Text>
                  <Text style={[styles.tableHeaderText, { flex: 1 }]}>Category</Text>
                  <Text style={[styles.tableHeaderText, { flex: 1 }]}>Vendor</Text>
                  <Text style={[styles.tableHeaderText, { width: 70 }]}>Amount</Text>
                </View>

                {paginatedResults.map((expense, index) => {
                  const d = new Date(expense.date);
                  return (
                    <View key={expense.expense_id} style={styles.tableRow}>
                      <Text style={[styles.tableCell, { width: 30 }]}>
                        {page * pageSize + index + 1}
                      </Text>
                      <Text style={[styles.tableCell, { flex: 1 }]} numberOfLines={1}>
                        {d.toLocaleDateString()}
                      </Text>
                      <Text style={[styles.tableCell, { flex: 1 }]} numberOfLines={1}>
                        {expense.category}
                      </Text>
                      <Text style={[styles.tableCell, { flex: 1 }]} numberOfLines={1}>
                        {expense.spent_on}
                      </Text>
                      <Text style={[styles.tableCellAmount, { width: 70 }]}>
                        {currencySymbol}{expense.amount.toFixed(0)}
                      </Text>
                    </View>
                  );
                })}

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
                    <Text style={styles.pageText}>{page + 1} / {totalPages}</Text>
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
        )}

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Category Filter Modal */}
      <Modal visible={showCategoryModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowCategoryModal(false)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Categories</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setSelectedCategories([])}
            >
              <Text style={styles.clearButtonText}>Clear All</Text>
            </TouchableOpacity>
            <ScrollView style={styles.modalList}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat.category_id}
                  style={[
                    styles.modalItem,
                    selectedCategories.includes(cat.name) && styles.modalItemSelected,
                  ]}
                  onPress={() => toggleCategory(cat.name)}
                >
                  <Text style={[
                    styles.modalItemText,
                    selectedCategories.includes(cat.name) && styles.modalItemTextSelected,
                  ]}>
                    {cat.name}
                  </Text>
                  {selectedCategories.includes(cat.name) && (
                    <Ionicons name="checkmark" size={20} color="#6366f1" />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalDoneButton}
              onPress={() => setShowCategoryModal(false)}
            >
              <Text style={styles.modalDoneText}>Done</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Spent On Filter Modal */}
      <Modal visible={showSpentOnModal} transparent animationType="slide">
        <Pressable style={styles.modalOverlay} onPress={() => setShowSpentOnModal(false)}>
          <Pressable style={styles.modalContent} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Vendors</Text>
              <TouchableOpacity onPress={() => setShowSpentOnModal(false)}>
                <Ionicons name="close" size={24} color="#fff" />
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setSelectedSpentOns([])}
            >
              <Text style={styles.clearButtonText}>Clear All</Text>
            </TouchableOpacity>
            <ScrollView style={styles.modalList}>
              {spentOns.length === 0 ? (
                <Text style={styles.modalEmptyText}>No vendors available</Text>
              ) : (
                spentOns.map((sp) => (
                  <TouchableOpacity
                    key={sp.spenton_id}
                    style={[
                      styles.modalItem,
                      selectedSpentOns.includes(sp.name) && styles.modalItemSelected,
                    ]}
                    onPress={() => toggleSpentOn(sp.name)}
                  >
                    <Text style={[
                      styles.modalItemText,
                      selectedSpentOns.includes(sp.name) && styles.modalItemTextSelected,
                    ]}>
                      {sp.name}
                    </Text>
                    {selectedSpentOns.includes(sp.name) && (
                      <Ionicons name="checkmark" size={20} color="#6366f1" />
                    )}
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
            <TouchableOpacity
              style={styles.modalDoneButton}
              onPress={() => setShowSpentOnModal(false)}
            >
              <Text style={styles.modalDoneText}>Done</Text>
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
  header: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    marginTop: 16,
    marginBottom: 24,
  },
  filterSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  inputLabel: {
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
    padding: 12,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
  },
  dateDisplay: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1a1a1a',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  dateText: {
    color: '#fff',
    fontSize: 14,
  },
  selectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  selectorText: {
    color: '#fff',
    fontSize: 14,
  },
  selectorPlaceholder: {
    color: '#6b7280',
    fontSize: 14,
  },
  searchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#6366f1',
    padding: 16,
    borderRadius: 12,
    marginTop: 20,
  },
  searchButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },
  resultsSection: {
    marginBottom: 24,
  },
  resultsSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  resultsCount: {
    color: '#9ca3af',
    fontSize: 14,
  },
  resultsTotal: {
    color: '#6366f1',
    fontSize: 16,
    fontWeight: '600',
  },
  chartContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
  },
  chartCenterText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  legendContainer: {
    flex: 1,
    marginLeft: 16,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  legendText: {
    color: '#d1d5db',
    fontSize: 12,
  },
  exportButtons: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  exportButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1a1a1a',
    padding: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  exportButtonText: {
    color: '#22c55e',
    fontSize: 14,
    fontWeight: '500',
  },
  exportButtonTextPDF: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '500',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#1a1a2e',
    padding: 10,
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
    padding: 10,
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
    textAlign: 'right',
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
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
  },
  clearButton: {
    alignSelf: 'flex-end',
    marginBottom: 12,
  },
  clearButtonText: {
    color: '#6366f1',
    fontSize: 14,
  },
  modalList: {
    maxHeight: 300,
  },
  modalItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 10,
    marginBottom: 8,
    backgroundColor: '#2a2a2a',
  },
  modalItemSelected: {
    backgroundColor: 'rgba(99, 102, 241, 0.2)',
    borderWidth: 1,
    borderColor: '#6366f1',
  },
  modalItemText: {
    color: '#fff',
    fontSize: 16,
  },
  modalItemTextSelected: {
    color: '#6366f1',
    fontWeight: '600',
  },
  modalEmptyText: {
    color: '#6b7280',
    fontSize: 14,
    textAlign: 'center',
    padding: 20,
  },
  modalDoneButton: {
    backgroundColor: '#6366f1',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  modalDoneText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
