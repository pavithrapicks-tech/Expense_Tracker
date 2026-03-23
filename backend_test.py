#!/usr/bin/env python3
"""
DailySpend Expense Tracker Backend API Tests
Tests all backend APIs with authentication
"""

import requests
import json
from datetime import datetime, timezone
import sys

# Test configuration
BASE_URL = "https://expense-track-app.preview.emergentagent.com/api"
SESSION_TOKEN = "test_session_1774240059396"
USER_ID = "test-user-1774240059396"

# Headers for authenticated requests
AUTH_HEADERS = {
    "Authorization": f"Bearer {SESSION_TOKEN}",
    "Content-Type": "application/json"
}

def test_auth_me():
    """Test GET /api/auth/me"""
    print("🔐 Testing Auth Me Endpoint...")
    try:
        response = requests.get(f"{BASE_URL}/auth/me", headers=AUTH_HEADERS)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Auth working - User: {data.get('name')} ({data.get('email')})")
            return True, data
        else:
            print(f"❌ Auth failed: {response.text}")
            return False, None
    except Exception as e:
        print(f"❌ Auth error: {e}")
        return False, None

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
                               headers={"Content-Type": "application/json"})
        print(f"POST Category Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            category_id = data.get('category_id')
            print(f"✅ Created category: {data.get('name')} (ID: {category_id})")
            
            # Test PUT update category
            updated_category = {"name": "Updated Test Category"}
            response = requests.put(f"{BASE_URL}/categories/{category_id}", 
                                  json=updated_category,
                                  headers={"Content-Type": "application/json"})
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
                               headers={"Content-Type": "application/json"})
        print(f"POST Spent On Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            spenton_id = data.get('spenton_id')
            print(f"✅ Created spent on: {data.get('name')} (ID: {spenton_id})")
            
            # Test PUT update spent on
            updated_spenton = {"name": "Updated Test Vendor"}
            response = requests.put(f"{BASE_URL}/spenton/{spenton_id}", 
                                  json=updated_spenton,
                                  headers={"Content-Type": "application/json"})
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
                              headers={"Content-Type": "application/json"})
        print(f"PUT Settings Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            print(f"✅ Updated currency to: {data.get('currency_symbol')}")
            
            # Reset back to $
            reset_settings = {"currency_symbol": "$"}
            requests.put(f"{BASE_URL}/settings", 
                        json=reset_settings,
                        headers={"Content-Type": "application/json"})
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
        response = requests.get(f"{BASE_URL}/expenses", headers=AUTH_HEADERS)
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
                               headers=AUTH_HEADERS)
        print(f"POST Expense Status: {response.status_code}")
        
        if response.status_code == 200:
            data = response.json()
            expense_id = data.get('expense_id')
            print(f"✅ Created expense: ${data.get('amount')} at {data.get('spent_on')} (ID: {expense_id})")
            
            # Test GET expenses again (should have 1 now)
            response = requests.get(f"{BASE_URL}/expenses", headers=AUTH_HEADERS)
            if response.status_code == 200:
                expenses = response.json()
                print(f"✅ Now have {len(expenses)} expenses")
            
            # Test today's total
            response = requests.get(f"{BASE_URL}/expenses/today-total", headers=AUTH_HEADERS)
            print(f"Today Total Status: {response.status_code}")
            if response.status_code == 200:
                total_data = response.json()
                print(f"✅ Today's total: ${total_data.get('total')}")
            
            # Test recent expenses
            response = requests.get(f"{BASE_URL}/expenses/recent", headers=AUTH_HEADERS)
            print(f"Recent Expenses Status: {response.status_code}")
            if response.status_code == 200:
                recent = response.json()
                print(f"✅ Recent expenses: {len(recent)} items")
            
            # Test expense stats
            response = requests.get(f"{BASE_URL}/expenses/stats", headers=AUTH_HEADERS)
            print(f"Expense Stats Status: {response.status_code}")
            if response.status_code == 200:
                stats = response.json()
                print(f"✅ Stats - Total: ${stats.get('total_spent')}, Transactions: {stats.get('transaction_count')}")
            
            # Test profile stats
            response = requests.get(f"{BASE_URL}/expenses/profile-stats", headers=AUTH_HEADERS)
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
                                   headers=AUTH_HEADERS)
            print(f"Batch Import Status: {response.status_code}")
            if response.status_code == 200:
                batch_data = response.json()
                print(f"✅ Batch imported: {batch_data.get('imported')} expenses")
            
            # Test DELETE expense
            response = requests.delete(f"{BASE_URL}/expenses/{expense_id}", headers=AUTH_HEADERS)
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

def main():
    """Run all backend API tests"""
    print("🚀 Starting DailySpend Backend API Tests")
    print(f"Base URL: {BASE_URL}")
    print(f"Session Token: {SESSION_TOKEN[:20]}...")
    print("=" * 60)
    
    results = {}
    
    # Test authentication first
    auth_success, user_data = test_auth_me()
    results['auth'] = auth_success
    
    if not auth_success:
        print("\n❌ Authentication failed - stopping tests")
        return False
    
    # Test all APIs
    results['categories'] = test_categories()
    results['spenton'] = test_spenton()
    results['settings'] = test_settings()
    results['expenses'] = test_expenses()
    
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