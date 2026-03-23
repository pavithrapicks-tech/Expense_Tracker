import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiGet, apiPost, apiPut, apiDelete } from '../../utils/api';
import { useAuth } from '../../contexts/AuthContext';

interface Category {
  category_id: string;
  name: string;
}

interface SpentOn {
  spenton_id: string;
  name: string;
}

export default function SettingsScreen() {
  const { isAuthenticated } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [spentOns, setSpentOns] = useState<SpentOn[]>([]);
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [loading, setLoading] = useState(true);

  // Modal state
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editType, setEditType] = useState<'category' | 'spenton' | null>(null);
  const [editItem, setEditItem] = useState<Category | SpentOn | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);

  // Delete modal
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(0);
  const [deleteItem, setDeleteItem] = useState<{ type: 'category' | 'spenton'; item: Category | SpentOn } | null>(null);

  // Clear data modal
  const [clearModalVisible, setClearModalVisible] = useState(false);
  const [clearConfirmStep, setClearConfirmStep] = useState(0);
  const [clearing, setClearing] = useState(false);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) return;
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
  }, [isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddCategory = () => {
    setEditType('category');
    setEditItem(null);
    setEditValue('');
    setEditModalVisible(true);
  };

  const handleEditCategory = (cat: Category) => {
    setEditType('category');
    setEditItem(cat);
    setEditValue(cat.name);
    setEditModalVisible(true);
  };

  const handleAddSpentOn = () => {
    setEditType('spenton');
    setEditItem(null);
    setEditValue('');
    setEditModalVisible(true);
  };

  const handleEditSpentOn = (sp: SpentOn) => {
    setEditType('spenton');
    setEditItem(sp);
    setEditValue(sp.name);
    setEditModalVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!editValue.trim()) {
      Alert.alert('Error', 'Name cannot be empty');
      return;
    }

    try {
      setSaving(true);
      if (editType === 'category') {
        if (editItem) {
          await apiPut(`/categories/${(editItem as Category).category_id}`, { name: editValue.trim() });
        } else {
          await apiPost('/categories', { name: editValue.trim() });
        }
      } else if (editType === 'spenton') {
        if (editItem) {
          await apiPut(`/spenton/${(editItem as SpentOn).spenton_id}`, { name: editValue.trim() });
        } else {
          await apiPost('/spenton', { name: editValue.trim() });
        }
      }
      setEditModalVisible(false);
      await loadData();
    } catch (error) {
      Alert.alert('Error', 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePress = (type: 'category' | 'spenton', item: Category | SpentOn) => {
    setDeleteItem({ type, item });
    setDeleteConfirmStep(1);
    setDeleteModalVisible(true);
  };

  const handleDeleteConfirm = async () => {
    if (deleteConfirmStep === 1) {
      setDeleteConfirmStep(2);
      return;
    }

    if (deleteItem) {
      try {
        if (deleteItem.type === 'category') {
          await apiDelete(`/categories/${(deleteItem.item as Category).category_id}`);
        } else {
          await apiDelete(`/spenton/${(deleteItem.item as SpentOn).spenton_id}`);
        }
        setDeleteModalVisible(false);
        setDeleteConfirmStep(0);
        setDeleteItem(null);
        await loadData();
      } catch (error) {
        Alert.alert('Error', 'Failed to delete');
      }
    }
  };

  const handleSaveCurrency = async () => {
    try {
      await apiPut('/settings', { currency_symbol: currencySymbol });
      Alert.alert('Success', 'Currency symbol updated');
    } catch (error) {
      Alert.alert('Error', 'Failed to update currency');
    }
  };

  const handleClearData = () => {
    setClearConfirmStep(1);
    setClearModalVisible(true);
  };

  const handleClearConfirm = async () => {
    if (clearConfirmStep === 1) {
      setClearConfirmStep(2);
      return;
    }

    try {
      setClearing(true);
      await apiDelete('/expenses/clear-all');
      setClearModalVisible(false);
      setClearConfirmStep(0);
      Alert.alert('Success', 'All expenses have been deleted');
    } catch (error) {
      Alert.alert('Error', 'Failed to clear data');
    } finally {
      setClearing(false);
    }
  };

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
          <Text style={styles.header}>Settings</Text>

          {/* Categories Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Manage Categories</Text>
              <TouchableOpacity style={styles.addButton} onPress={handleAddCategory}>
                <Ionicons name="add" size={20} color="#6366f1" />
              </TouchableOpacity>
            </View>
            {categories.map(cat => (
              <View key={cat.category_id} style={styles.listItem}>
                <Text style={styles.listItemText}>{cat.name}</Text>
                <View style={styles.listItemActions}>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleEditCategory(cat)}
                  >
                    <Ionicons name="pencil" size={18} color="#6366f1" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.actionButton}
                    onPress={() => handleDeletePress('category', cat)}
                  >
                    <Ionicons name="trash" size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>

          {/* Spent On Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Manage Vendors/Places</Text>
              <TouchableOpacity style={styles.addButton} onPress={handleAddSpentOn}>
                <Ionicons name="add" size={20} color="#6366f1" />
              </TouchableOpacity>
            </View>
            {spentOns.length === 0 ? (
              <Text style={styles.emptyText}>No vendors added yet</Text>
            ) : (
              spentOns.map(sp => (
                <View key={sp.spenton_id} style={styles.listItem}>
                  <Text style={styles.listItemText}>{sp.name}</Text>
                  <View style={styles.listItemActions}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleEditSpentOn(sp)}
                    >
                      <Ionicons name="pencil" size={18} color="#6366f1" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleDeletePress('spenton', sp)}
                    >
                      <Ionicons name="trash" size={18} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </View>

          {/* Currency Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Currency Symbol</Text>
            <View style={styles.currencyRow}>
              <TextInput
                style={styles.currencyInput}
                value={currencySymbol}
                onChangeText={setCurrencySymbol}
                placeholder="$"
                placeholderTextColor="#6b7280"
                maxLength={5}
              />
              <TouchableOpacity style={styles.saveButton} onPress={handleSaveCurrency}>
                <Text style={styles.saveButtonText}>Save</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>Examples: $, £, €, ₹, ¥</Text>
          </View>

          {/* Clear Data Section */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Danger Zone</Text>
            <TouchableOpacity style={styles.dangerButton} onPress={handleClearData}>
              <Ionicons name="warning" size={20} color="#ef4444" />
              <Text style={styles.dangerButtonText}>Clear All My Expenses</Text>
            </TouchableOpacity>
            <Text style={styles.hint}>This will permanently delete all your expense records.</Text>
          </View>

          <View style={{ height: 100 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Edit Modal */}
      <Modal visible={editModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              {editItem ? 'Edit' : 'Add'} {editType === 'category' ? 'Category' : 'Vendor'}
            </Text>
            <TextInput
              style={styles.modalInput}
              value={editValue}
              onChangeText={setEditValue}
              placeholder={`Enter ${editType === 'category' ? 'category' : 'vendor'} name`}
              placeholderTextColor="#6b7280"
              autoFocus
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => setEditModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalSaveButton, saving && styles.disabledButton]}
                onPress={handleSaveEdit}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalSaveText}>Save</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Delete Modal */}
      <Modal visible={deleteModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons
              name={deleteConfirmStep === 1 ? 'warning' : 'alert-circle'}
              size={48}
              color="#ef4444"
            />
            <Text style={styles.modalTitle}>
              {deleteConfirmStep === 1 ? 'Delete Item?' : 'Are you sure?'}
            </Text>
            <Text style={styles.modalText}>
              {deleteConfirmStep === 1
                ? `This will delete "${deleteItem?.item.name}"`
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

      {/* Clear Data Modal */}
      <Modal visible={clearModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons
              name={clearConfirmStep === 1 ? 'warning' : 'skull'}
              size={48}
              color="#ef4444"
            />
            <Text style={styles.modalTitle}>
              {clearConfirmStep === 1 ? 'Clear All Data?' : 'Final Warning!'}
            </Text>
            <Text style={styles.modalText}>
              {clearConfirmStep === 1
                ? 'This will permanently delete all your expenses.'
                : 'This action CANNOT be undone. All your data will be lost forever.'}
            </Text>
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.modalCancelButton}
                onPress={() => {
                  setClearModalVisible(false);
                  setClearConfirmStep(0);
                }}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalDeleteButton, clearing && styles.disabledButton]}
                onPress={handleClearConfirm}
                disabled={clearing}
              >
                {clearing ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.modalDeleteText}>
                    {clearConfirmStep === 1 ? 'Continue' : 'Delete All'}
                  </Text>
                )}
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
  header: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
    marginTop: 16,
    marginBottom: 24,
  },
  section: {
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  addButton: {
    padding: 8,
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderRadius: 8,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1a1a1a',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
  },
  listItemText: {
    color: '#fff',
    fontSize: 16,
    flex: 1,
  },
  listItemActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    padding: 8,
  },
  emptyText: {
    color: '#6b7280',
    fontSize: 14,
    textAlign: 'center',
    padding: 16,
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  currencyInput: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 14,
    color: '#fff',
    fontSize: 18,
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  saveButton: {
    backgroundColor: '#6366f1',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 10,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  hint: {
    color: '#6b7280',
    fontSize: 12,
    marginTop: 8,
  },
  dangerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    padding: 16,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  dangerButtonText: {
    color: '#ef4444',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    width: '85%',
    maxWidth: 340,
  },
  modalTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 16,
  },
  modalText: {
    color: '#9ca3af',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  modalInput: {
    width: '100%',
    backgroundColor: '#2a2a2a',
    borderRadius: 10,
    padding: 14,
    color: '#fff',
    fontSize: 16,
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
  modalSaveButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
    backgroundColor: '#6366f1',
  },
  modalSaveText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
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
  disabledButton: {
    opacity: 0.6,
  },
});
