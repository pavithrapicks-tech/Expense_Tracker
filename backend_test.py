#!/usr/bin/env python3
"""
DailySpend Expense Tracker Backend API Tests
Tests all backend APIs without authentication (DEFAULT_USER_ID approach)
"""

import requests
import json
from datetime import datetime, timezone
import sys

# Test configuration
BASE_URL = "https://expense-mobile-2.preview.emergentagent.com/api"

# Headers for requests (no auth needed)
HEADERS = {
    "Content-Type": "application/json"
}

def test_categories():
    """Test Categories CRUD APIs"""
    print("\n📂 Testing Categories APIs...")
    
    # Test GET categories
    try:
        response = requests.get(f"{BASE_URL}/categories")
        print(f"GET Categories Status: {response.status_code}")
        
        if response.status_code == 200:
            categories = response.json()
            print(f"✅ Found {len(categories)} default categories")
            for cat in categories[:3]:  # Show first 3
                print(f"  - {cat.get('name')}")
        else:
            print(f"❌ GET Categories failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ GET Categories error: {e}")
        return False
    
    # Test POST new category
    try:
        new_category = {"name": "Test Category"}
        response = requests.post(f"{BASE_URL}/categories", 
                               json=new_category, 
                               headers=HEADERS)
        print(f"POST Category Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            category_id = data.get('category_id')
            print(f"✅ Created category: {data.get('name')} (ID: {category_id})")
            
            # Test PUT update category
            updated_category = {"name": "Updated Test Category"}
            response = requests.put(f"{BASE_URL}/categories/{category_id}", 
                                  json=updated_category,
                                  headers=HEADERS)
            print(f"PUT Category Status: {response.status_code}")
            
            if response.status_code == 200:
                print("✅ Category updated successfully")
            else:
                print(f"❌ PUT Category failed: {response.text}")
            
            # Test DELETE category
            response = requests.delete(f"{BASE_URL}/categories/{category_id}")
            print(f"DELETE Category Status: {response.status_code}")
            
            if response.status_code == 200:
                print("✅ Category deleted successfully")
            else:
                print(f"❌ DELETE Category failed: {response.text}")
                
        else:
            print(f"❌ POST Category failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Categories CRUD error: {e}")
        return False
    
    return True

def test_spenton():
    """Test Spent On CRUD APIs"""
    print("\n🏪 Testing Spent On APIs...")
    
    # Test GET spenton
    try:
        response = requests.get(f"{BASE_URL}/spenton")
        print(f"GET Spent On Status: {response.status_code}")
        
        if response.status_code == 200:
            spentons = response.json()
            print(f"✅ Found {len(spentons)} spent on entries")
        else:
            print(f"❌ GET Spent On failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ GET Spent On error: {e}")
        return False
    
    # Test POST new spent on
    try:
        new_spenton = {"name": "Test Vendor"}
        response = requests.post(f"{BASE_URL}/spenton", 
                               json=new_spenton, 
                               headers=HEADERS)
        print(f"POST Spent On Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            spenton_id = data.get('spenton_id')
            print(f"✅ Created spent on: {data.get('name')} (ID: {spenton_id})")
            
            # Test PUT update spent on
            updated_spenton = {"name": "Updated Test Vendor"}
            response = requests.put(f"{BASE_URL}/spenton/{spenton_id}", 
                                  json=updated_spenton,
                                  headers=HEADERS)
            print(f"PUT Spent On Status: {response.status_code}")
            
            if response.status_code == 200:
                print("✅ Spent On updated successfully")
            else:
                print(f"❌ PUT Spent On failed: {response.text}")
            
            # Test DELETE spent on
            response = requests.delete(f"{BASE_URL}/spenton/{spenton_id}")
            print(f"DELETE Spent On Status: {response.status_code}")
            
            if response.status_code == 200:
                print("✅ Spent On deleted successfully")
            else:
                print(f"❌ DELETE Spent On failed: {response.text}")
                
        else:
            print(f"❌ POST Spent On failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Spent On CRUD error: {e}")
        return False
    
    return True

def test_settings():
    """Test Settings APIs"""
    print("\n⚙️ Testing Settings APIs...")
    
    # Test GET settings
    try:
        response = requests.get(f"{BASE_URL}/settings")
        print(f"GET Settings Status: {response.status_code}")
        
        if response.status_code == 200:
            settings = response.json()
            print(f"✅ Current currency: {settings.get('currency_symbol')}")
        else:
            print(f"❌ GET Settings failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ GET Settings error: {e}")
        return False
    
    # Test PUT settings
    try:
        new_settings = {"currency_symbol": "€"}
        response = requests.put(f"{BASE_URL}/settings", 
                              json=new_settings,
                              headers=HEADERS)
        print(f"PUT Settings Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Updated currency to: {data.get('currency_symbol')}")
            
            # Reset back to $
            reset_settings = {"currency_symbol": "$"}
            requests.put(f"{BASE_URL}/settings", 
                        json=reset_settings,
                        headers=HEADERS)
            print("✅ Reset currency back to $")
        else:
            print(f"❌ PUT Settings failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Settings error: {e}")
        return False
    
    return True

def test_expenses():
    """Test Expenses CRUD and Stats APIs"""
    print("\n💰 Testing Expenses APIs...")
    
    # Test GET expenses (should be empty initially)
    try:
        response = requests.get(f"{BASE_URL}/expenses")
        print(f"GET Expenses Status: {response.status_code}")
        
        if response.status_code == 200:
            expenses = response.json()
            print(f"✅ Found {len(expenses)} existing expenses")
        else:
            print(f"❌ GET Expenses failed: {response.text}")
            return False
    except Exception as e:
        print(f"❌ GET Expenses error: {e}")
        return False
    
    # Test POST new expense
    try:
        new_expense = {
            "date": "2025-01-20T10:00:00Z",
            "amount": 25.50,
            "category": "Food",
            "spent_on": "McDonald's",
            "notes": "lunch"
        }
        response = requests.post(f"{BASE_URL}/expenses", 
                               json=new_expense, 
                               headers=HEADERS)
        print(f"POST Expense Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            expense_id = data.get('expense_id')
            print(f"✅ Created expense: ${data.get('amount')} at {data.get('spent_on')} (ID: {expense_id})")
            
            # Test GET expenses again (should have 1 now)
            response = requests.get(f"{BASE_URL}/expenses")
            if response.status_code == 200:
                expenses = response.json()
                print(f"✅ Now have {len(expenses)} expenses")
            
            # Test today's total
            response = requests.get(f"{BASE_URL}/expenses/today-total")
            print(f"Today Total Status: {response.status_code}")
            if response.status_code == 200:
                total_data = response.json()
                print(f"✅ Today's total: ${total_data.get('total')}")
            
            # Test recent expenses
            response = requests.get(f"{BASE_URL}/expenses/recent")
            print(f"Recent Expenses Status: {response.status_code}")
            if response.status_code == 200:
                recent = response.json()
                print(f"✅ Recent expenses: {len(recent)} items")
            
            # Test expense stats
            response = requests.get(f"{BASE_URL}/expenses/stats")
            print(f"Expense Stats Status: {response.status_code}")
            if response.status_code == 200:
                stats = response.json()
                print(f"✅ Stats - Total: ${stats.get('total_spent')}, Transactions: {stats.get('transaction_count')}")
            
            # Test profile stats
            response = requests.get(f"{BASE_URL}/expenses/profile-stats")
            print(f"Profile Stats Status: {response.status_code}")
            if response.status_code == 200:
                profile_stats = response.json()
                print(f"✅ Profile - Total expenses: {profile_stats.get('total_expenses')}, Total spent: ${profile_stats.get('total_spent')}")
            
            # Test batch import
            batch_expenses = {
                "expenses": [
                    {
                        "date": "2025-01-20T12:00:00Z",
                        "amount": 15.75,
                        "category": "Transport",
                        "spent_on": "Uber",
                        "notes": "ride to work"
                    },
                    {
                        "date": "2025-01-20T14:00:00Z",
                        "amount": 8.50,
                        "category": "Food",
                        "spent_on": "Starbucks",
                        "notes": "coffee"
                    }
                ]
            }
            response = requests.post(f"{BASE_URL}/expenses/batch", 
                                   json=batch_expenses, 
                                   headers=HEADERS)
            print(f"Batch Import Status: {response.status_code}")
            if response.status_code == 200:
                batch_data = response.json()
                print(f"✅ Batch imported: {batch_data.get('imported')} expenses")
            
            # Test DELETE expense
            response = requests.delete(f"{BASE_URL}/expenses/{expense_id}")
            print(f"DELETE Expense Status: {response.status_code}")
            
            if response.status_code == 200:
                print("✅ Expense deleted successfully")
            else:
                print(f"❌ DELETE Expense failed: {response.text}")
                
        else:
            print(f"❌ POST Expense failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Expenses error: {e}")
        return False
    
    return True

def test_edit_expense():
    """Test Edit Expense API (PUT /api/expenses/{expense_id})"""
    print("\n✏️ Testing Edit Expense API...")
    
    # Step 1: Create an expense to edit
    try:
        original_expense = {
            "date": "2025-01-20T10:00:00Z",
            "amount": 30.00,
            "category": "Food",
            "spent_on": "Pizza Palace",
            "notes": "dinner"
        }
        response = requests.post(f"{BASE_URL}/expenses", 
                               json=original_expense, 
                               headers=HEADERS)
        print(f"Creating test expense - Status: {response.status_code}")
        
        if response.status_code != 200:
            print(f"❌ Failed to create test expense: {response.text}")
            return False
            
        created_expense = response.json()
        expense_id = created_expense.get('expense_id')
        print(f"✅ Created test expense: ${created_expense.get('amount')} at {created_expense.get('spent_on')} (ID: {expense_id})")
        
    except Exception as e:
        print(f"❌ Error creating test expense: {e}")
        return False
    
    # Step 2: Test PUT with valid expense_id - update all fields
    try:
        updated_expense = {
            "date": "2025-01-21T15:30:00Z",
            "amount": 45.75,
            "category": "Entertainment",
            "spent_on": "Cinema World",
            "notes": "movie night with friends"
        }
        response = requests.put(f"{BASE_URL}/expenses/{expense_id}", 
                              json=updated_expense, 
                              headers=HEADERS)
        print(f"PUT Expense Status: {response.status_code}")
        
        if response.status_code == 200:
            print("✅ Expense updated successfully")
            
            # Verify the update by getting the expense
            response = requests.get(f"{BASE_URL}/expenses")
            if response.status_code == 200:
                expenses = response.json()
                updated_exp = None
                for exp in expenses:
                    if exp.get('expense_id') == expense_id:
                        updated_exp = exp
                        break
                
                if updated_exp:
                    print(f"✅ Verified update - Amount: ${updated_exp.get('amount')}, Category: {updated_exp.get('category')}, Spent On: {updated_exp.get('spent_on')}")
                    
                    # Check if all fields were updated correctly
                    if (updated_exp.get('amount') == 45.75 and 
                        updated_exp.get('category') == "Entertainment" and 
                        updated_exp.get('spent_on') == "Cinema World" and
                        updated_exp.get('notes') == "movie night with friends"):
                        print("✅ All fields updated correctly")
                    else:
                        print("❌ Some fields were not updated correctly")
                        return False
                else:
                    print("❌ Could not find updated expense")
                    return False
            else:
                print(f"❌ Failed to verify update: {response.text}")
                return False
        else:
            print(f"❌ PUT Expense failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Edit expense error: {e}")
        return False
    
    # Step 3: Test auto-creation of new category and spent_on
    try:
        new_category_expense = {
            "date": "2025-01-22T12:00:00Z",
            "amount": 120.00,
            "category": "New Test Category",
            "spent_on": "New Test Vendor",
            "notes": "testing auto-creation"
        }
        response = requests.put(f"{BASE_URL}/expenses/{expense_id}", 
                              json=new_category_expense, 
                              headers=HEADERS)
        print(f"PUT with new category/vendor - Status: {response.status_code}")
        
        if response.status_code == 200:
            print("✅ Updated with new category and vendor")
            
            # Check if new category was created
            response = requests.get(f"{BASE_URL}/categories")
            if response.status_code == 200:
                categories = response.json()
                new_cat_found = any(cat.get('name') == "New Test Category" for cat in categories)
                if new_cat_found:
                    print("✅ New category auto-created successfully")
                else:
                    print("❌ New category was not auto-created")
                    return False
            
            # Check if new spent_on was created
            response = requests.get(f"{BASE_URL}/spenton")
            if response.status_code == 200:
                spentons = response.json()
                new_vendor_found = any(sp.get('name') == "New Test Vendor" for sp in spentons)
                if new_vendor_found:
                    print("✅ New vendor auto-created successfully")
                else:
                    print("❌ New vendor was not auto-created")
                    return False
        else:
            print(f"❌ PUT with new category/vendor failed: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Auto-creation test error: {e}")
        return False
    
    # Step 4: Test PUT with invalid expense_id (should return 404)
    try:
        invalid_expense = {
            "date": "2025-01-20T10:00:00Z",
            "amount": 10.00,
            "category": "Food",
            "spent_on": "Test",
            "notes": "should fail"
        }
        response = requests.put(f"{BASE_URL}/expenses/invalid_expense_id", 
                              json=invalid_expense, 
                              headers=HEADERS)
        print(f"PUT with invalid ID - Status: {response.status_code}")
        
        if response.status_code == 404:
            print("✅ Correctly returned 404 for invalid expense ID")
        else:
            print(f"❌ Expected 404 but got {response.status_code}: {response.text}")
            return False
            
    except Exception as e:
        print(f"❌ Invalid ID test error: {e}")
        return False
    
    # Step 5: Clean up - delete the test expense
    try:
        response = requests.delete(f"{BASE_URL}/expenses/{expense_id}")
        if response.status_code == 200:
            print("✅ Test expense cleaned up successfully")
        else:
            print(f"⚠️ Failed to clean up test expense: {response.text}")
            
    except Exception as e:
        print(f"⚠️ Cleanup error: {e}")
    
    return True

def main():
    """Run all backend API tests"""
    print("🚀 Starting DailySpend Backend API Tests")
    print(f"Base URL: {BASE_URL}")
    print("Authentication: DISABLED (using DEFAULT_USER_ID)")
    print("=" * 60)
    
    results = {}
    
    # Test all APIs (no authentication needed)
    results['categories'] = test_categories()
    results['spenton'] = test_spenton()
    results['settings'] = test_settings()
    results['expenses'] = test_expenses()
    results['edit_expense'] = test_edit_expense()  # New Edit Expense API test
    
    # Summary
    print("\n" + "=" * 60)
    print("📊 TEST SUMMARY")
    print("=" * 60)
    
    total_tests = len(results)
    passed_tests = sum(results.values())
    
    for test_name, passed in results.items():
        status = "✅ PASS" if passed else "❌ FAIL"
        print(f"{test_name.upper():<15} {status}")
    
    print(f"\nOverall: {passed_tests}/{total_tests} tests passed")
    
    if passed_tests == total_tests:
        print("🎉 All backend APIs are working correctly!")
        return True
    else:
        print("⚠️ Some backend APIs have issues")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)