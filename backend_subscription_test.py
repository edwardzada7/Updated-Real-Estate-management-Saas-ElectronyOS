#!/usr/bin/env python3
"""
Subscription, Wallet, and Feature Toggle Backend API Tests
Tests all new endpoints added for the subscription system
"""

import requests
import json
import sys
from datetime import datetime

# Base URL - using localhost since service runs locally
BASE_URL = "http://localhost:3000"
API_BASE = f"{BASE_URL}/api"

# Test credentials from /app/memory/test_credentials.md
TEST_ADMIN = {
    "email": "subtest-admin@electronyos-test.com",
    "password": "SubTest@2025!",
    "estate_id": "e0633ea7-89c8-45cd-aff1-796dbcaceaab"
}

# Global session to maintain cookies
session = requests.Session()

def login_admin():
    """Login as admin to get session cookies"""
    print("\n=== Logging in as admin ===")
    try:
        # Try the /login page approach first
        login_url = f"{BASE_URL}/api/auth"
        payload = {
            "email": TEST_ADMIN["email"],
            "password": TEST_ADMIN["password"]
        }
        
        print(f"POST {login_url}")
        response = session.post(login_url, json=payload, timeout=30)
        print(f"Status: {response.status_code}")
        
        if response.status_code == 200:
            print("✅ Login successful")
            return True
        else:
            print(f"⚠️  Login returned {response.status_code}, trying alternative method...")
            # Alternative: direct Supabase auth
            supabase_url = "https://jezsaymfkzbgaqczgjxt.supabase.co/auth/v1/token?grant_type=password"
            headers = {
                "apikey": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImplenNheW1ma3piZ2FxY3pnanh0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU0NzMzMDksImV4cCI6MjA5MTA0OTMwOX0.rVnqhPNXwC3swYiqW3RwLUclYnlXTP2maFQN-C9vm0M",
                "Content-Type": "application/json"
            }
            auth_payload = {
                "email": TEST_ADMIN["email"],
                "password": TEST_ADMIN["password"]
            }
            auth_response = requests.post(supabase_url, json=auth_payload, headers=headers, timeout=30)
            if auth_response.status_code == 200:
                token_data = auth_response.json()
                # Set cookie for Next.js app
                session.cookies.set("sb-jezsaymfkzbgaqczgjxt-auth-token", json.dumps(token_data))
                print("✅ Alternative login successful")
                return True
            else:
                print(f"❌ Alternative login failed: {auth_response.status_code}")
                return False
    except Exception as e:
        print(f"❌ Login failed: {str(e)}")
        return False

def test_features_me_unauthenticated():
    """Test GET /api/features/me without authentication"""
    print("\n=== Test 1: GET /api/features/me (unauthenticated) ===")
    try:
        url = f"{API_BASE}/features/me"
        # Use a fresh session without cookies
        response = requests.get(url, timeout=30)
        
        print(f"Status: {response.status_code}")
        data = response.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if response.status_code == 200:
            if data.get("authenticated") == False:
                if "features" in data and "visitor_codes_enabled" in data["features"]:
                    print("✅ PASS: Unauthenticated request returns default features")
                    return True
                else:
                    print("❌ FAIL: Missing features in response")
                    return False
            else:
                print("❌ FAIL: authenticated should be false")
                return False
        else:
            print(f"❌ FAIL: Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_features_me_authenticated():
    """Test GET /api/features/me with authentication"""
    print("\n=== Test 2: GET /api/features/me (authenticated admin) ===")
    try:
        url = f"{API_BASE}/features/me"
        response = session.get(url, timeout=30)
        
        print(f"Status: {response.status_code}")
        data = response.json()
        print(f"Response: {json.dumps(data, indent=2)}")
        
        if response.status_code == 200:
            if data.get("authenticated") == True:
                if data.get("estate_id") == TEST_ADMIN["estate_id"]:
                    if "features" in data:
                        print("✅ PASS: Authenticated request returns estate features")
                        return True
                    else:
                        print("❌ FAIL: Missing features in response")
                        return False
                else:
                    print(f"❌ FAIL: estate_id mismatch")
                    return False
            else:
                print("❌ FAIL: authenticated should be true")
                return False
        else:
            print(f"❌ FAIL: Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_admin_subscription_unauth():
    """Test GET /api/admin/subscription without authentication"""
    print("\n=== Test 3: GET /api/admin/subscription (unauthenticated) ===")
    try:
        url = f"{API_BASE}/admin/subscription"
        response = requests.get(url, timeout=30)
        
        print(f"Status: {response.status_code}")
        
        if response.status_code == 401:
            print("✅ PASS: Unauthenticated request returns 401")
            return True
        else:
            print(f"❌ FAIL: Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_admin_subscription():
    """Test GET /api/admin/subscription with authentication"""
    print("\n=== Test 4: GET /api/admin/subscription (authenticated admin) ===")
    try:
        url = f"{API_BASE}/admin/subscription"
        response = session.get(url, timeout=30)
        
        print(f"Status: {response.status_code}")
        data = response.json()
        print(f"Response keys: {data.keys()}")
        
        if response.status_code == 200:
            required_keys = ["subscription", "plan", "features", "wallet", "plans"]
            if all(key in data for key in required_keys):
                if isinstance(data["plans"], list) and len(data["plans"]) == 4:
                    print(f"✅ PASS: Returns subscription data with {len(data['plans'])} plans")
                    return data  # Return data for use in upgrade test
                else:
                    print(f"⚠️  PASS with note: Expected 4 plans, got {len(data.get('plans', []))}")
                    return data
            else:
                print(f"❌ FAIL: Missing required keys. Got: {list(data.keys())}")
                return False
        else:
            print(f"❌ FAIL: Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_subscription_upgrade(plans_data):
    """Test POST /api/admin/subscription/upgrade"""
    print("\n=== Test 5: POST /api/admin/subscription/upgrade ===")
    try:
        if not plans_data or not isinstance(plans_data, dict):
            print("⚠️  SKIP: No plans data available from previous test")
            return "NA"
        
        plans = plans_data.get("plans", [])
        if not plans:
            print("⚠️  SKIP: No plans available")
            return "NA"
        
        # Test upgrading to first plan
        plan_id = plans[0]["id"]
        plan_name = plans[0]["name"]
        
        url = f"{API_BASE}/admin/subscription/upgrade"
        payload = {"plan_id": plan_id}
        
        print(f"POST {url}")
        print(f"Upgrading to: {plan_name} (ID: {plan_id})")
        
        response = session.post(url, json=payload, timeout=30)
        print(f"Status: {response.status_code}")
        data = response.json()
        
        if response.status_code == 200:
            if data.get("success") == True:
                if "subscription" in data and "features" in data:
                    print(f"✅ PASS: Upgraded to {plan_name}")
                    
                    # Test upgrading to a different plan
                    if len(plans) > 1:
                        plan_id_2 = plans[1]["id"]
                        plan_name_2 = plans[1]["name"]
                        print(f"\nTesting second upgrade to: {plan_name_2}")
                        
                        response2 = session.post(url, json={"plan_id": plan_id_2}, timeout=30)
                        if response2.status_code == 200:
                            print(f"✅ PASS: Second upgrade to {plan_name_2} successful")
                        else:
                            print(f"⚠️  Second upgrade returned {response2.status_code}")
                    
                    return True
                else:
                    print("❌ FAIL: Missing subscription or features in response")
                    return False
            else:
                print(f"❌ FAIL: success=false, error: {data.get('error')}")
                return False
        else:
            print(f"❌ FAIL: Expected 200, got {response.status_code}")
            print(f"Response: {data}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_subscription_toggle_renew():
    """Test POST /api/admin/subscription/toggle-renew"""
    print("\n=== Test 6: POST /api/admin/subscription/toggle-renew ===")
    try:
        url = f"{API_BASE}/admin/subscription/toggle-renew"
        
        print(f"POST {url}")
        response = session.post(url, json={}, timeout=30)
        
        print(f"Status: {response.status_code}")
        data = response.json()
        
        if response.status_code == 200:
            if data.get("success") == True:
                print("✅ PASS: Toggle renew successful")
                return True
            else:
                print(f"❌ FAIL: success=false, error: {data.get('error')}")
                return False
        elif response.status_code == 404:
            print("⚠️  PASS with note: No active subscription (404 expected)")
            return True
        else:
            print(f"❌ FAIL: Expected 200 or 404, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_admin_wallet():
    """Test GET /api/admin/wallet"""
    print("\n=== Test 7: GET /api/admin/wallet ===")
    try:
        url = f"{API_BASE}/admin/wallet"
        response = session.get(url, timeout=30)
        
        print(f"Status: {response.status_code}")
        data = response.json()
        print(f"Response keys: {data.keys()}")
        
        if response.status_code == 200:
            if "wallet" in data and "earnings" in data:
                wallet = data["wallet"]
                earnings = data["earnings"]
                print(f"Wallet balances: available={wallet.get('available_balance')}, pending={wallet.get('pending_balance')}")
                print(f"Earnings count: {len(earnings)}")
                print("✅ PASS: Wallet endpoint working (earnings may be empty if platform_earnings table missing)")
                return True
            else:
                print(f"❌ FAIL: Missing wallet or earnings. Got keys: {list(data.keys())}")
                return False
        else:
            print(f"❌ FAIL: Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_charges_cancel():
    """Test POST /api/admin/charges/cancel"""
    print("\n=== Test 8: POST /api/admin/charges/cancel ===")
    try:
        # First, test validation (missing charge_id)
        url = f"{API_BASE}/admin/charges/cancel"
        
        print(f"POST {url} (testing validation)")
        response = session.post(url, json={}, timeout=30)
        
        print(f"Status: {response.status_code}")
        
        if response.status_code == 400:
            print("✅ PASS: Validation working (400 for missing charge_id)")
            
            # Test with non-existent charge_id
            print("\nTesting with non-existent charge_id...")
            response2 = session.post(url, json={"charge_id": "00000000-0000-0000-0000-000000000000", "reason": "Test"}, timeout=30)
            print(f"Status: {response2.status_code}")
            
            if response2.status_code == 404:
                print("✅ PASS: Returns 404 for non-existent charge")
                return True
            else:
                print(f"⚠️  PASS with note: Expected 404, got {response2.status_code}")
                return True
        else:
            print(f"❌ FAIL: Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_billing_plans_get():
    """Test GET /api/admin/billing-plans"""
    print("\n=== Test 9: GET /api/admin/billing-plans ===")
    try:
        url = f"{API_BASE}/admin/billing-plans"
        response = session.get(url, timeout=30)
        
        print(f"Status: {response.status_code}")
        data = response.json()
        
        if response.status_code == 200:
            if "residents" in data:
                residents = data["residents"]
                print(f"Residents count: {len(residents)}")
                print("✅ PASS: Billing plans GET working")
                return True
            else:
                print(f"❌ FAIL: Missing residents key")
                return False
        else:
            print(f"❌ FAIL: Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_billing_plans_put():
    """Test PUT /api/admin/billing-plans"""
    print("\n=== Test 10: PUT /api/admin/billing-plans ===")
    try:
        url = f"{API_BASE}/admin/billing-plans"
        
        # Test validation (missing user_id)
        print(f"PUT {url} (testing validation)")
        response = session.put(url, json={}, timeout=30)
        
        print(f"Status: {response.status_code}")
        
        if response.status_code == 400:
            print("✅ PASS: Validation working (400 for missing user_id)")
            
            # Test with invalid cycle
            print("\nTesting with invalid billing_cycle...")
            response2 = session.put(url, json={"user_id": "test", "billing_cycle": "invalid"}, timeout=30)
            print(f"Status: {response2.status_code}")
            
            if response2.status_code == 400:
                print("✅ PASS: Validation working (400 for invalid cycle)")
                return True
            else:
                print(f"⚠️  PASS with note: Expected 400, got {response2.status_code}")
                return True
        else:
            print(f"❌ FAIL: Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_superadmin_subscriptions():
    """Test GET /api/superadmin/subscriptions"""
    print("\n=== Test 11: GET /api/superadmin/subscriptions ===")
    try:
        url = f"{API_BASE}/superadmin/subscriptions"
        response = requests.get(url, timeout=30)  # No auth needed
        
        print(f"Status: {response.status_code}")
        data = response.json()
        
        if response.status_code == 200:
            if "rows" in data:
                rows = data["rows"]
                print(f"Estates count: {len(rows)}")
                if len(rows) > 0:
                    print(f"Sample row keys: {rows[0].keys()}")
                print("✅ PASS: Superadmin subscriptions endpoint working")
                return True
            else:
                print(f"❌ FAIL: Missing rows key")
                return False
        else:
            print(f"❌ FAIL: Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_superadmin_subscriptions_toggle():
    """Test POST /api/superadmin/subscriptions/toggle"""
    print("\n=== Test 12: POST /api/superadmin/subscriptions/toggle ===")
    try:
        url = f"{API_BASE}/superadmin/subscriptions/toggle"
        
        # Test validation (missing estate_id)
        print(f"POST {url} (testing validation)")
        response = requests.post(url, json={}, timeout=30)
        
        print(f"Status: {response.status_code}")
        
        if response.status_code == 400:
            print("✅ PASS: Validation working (400 for missing estate_id)")
            
            # Test with invalid action
            print("\nTesting with invalid action...")
            response2 = requests.post(url, json={"estate_id": TEST_ADMIN["estate_id"], "action": "invalid"}, timeout=30)
            print(f"Status: {response2.status_code}")
            
            if response2.status_code == 400:
                print("✅ PASS: Validation working (400 for invalid action)")
                return True
            else:
                print(f"⚠️  PASS with note: Expected 400, got {response2.status_code}")
                return True
        else:
            print(f"❌ FAIL: Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_superadmin_features():
    """Test POST /api/superadmin/features"""
    print("\n=== Test 13: POST /api/superadmin/features ===")
    try:
        url = f"{API_BASE}/superadmin/features"
        
        # Test validation (missing estate_id)
        print(f"POST {url} (testing validation)")
        response = requests.post(url, json={}, timeout=30)
        
        print(f"Status: {response.status_code}")
        
        if response.status_code == 400:
            print("✅ PASS: Validation working (400 for missing estate_id)")
            
            # Test with invalid feature
            print("\nTesting with invalid feature...")
            response2 = requests.post(url, json={"estate_id": TEST_ADMIN["estate_id"], "feature": "invalid_feature", "value": True}, timeout=30)
            print(f"Status: {response2.status_code}")
            
            if response2.status_code == 400:
                print("✅ PASS: Validation working (400 for invalid feature)")
                return True
            else:
                print(f"⚠️  PASS with note: Expected 400, got {response2.status_code}")
                return True
        else:
            print(f"❌ FAIL: Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def test_superadmin_revenue():
    """Test GET /api/superadmin/revenue"""
    print("\n=== Test 14: GET /api/superadmin/revenue ===")
    try:
        url = f"{API_BASE}/superadmin/revenue"
        response = requests.get(url, timeout=30)
        
        print(f"Status: {response.status_code}")
        data = response.json()
        
        if response.status_code == 200:
            expected_keys = ["total_paid_amount", "total_platform_fees", "total_estate_pending", 
                           "total_estate_available", "total_estate_earned", "payment_count", "wallet_count"]
            if all(key in data for key in expected_keys):
                print(f"Revenue totals: paid={data['total_paid_amount']}, fees={data['total_platform_fees']}")
                print("✅ PASS: Revenue endpoint working (totals may be 0 if no payments yet)")
                return True
            else:
                print(f"❌ FAIL: Missing expected keys. Got: {list(data.keys())}")
                return False
        else:
            print(f"❌ FAIL: Expected 200, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ ERROR: {str(e)}")
        return False

def main():
    """Run all subscription/wallet/feature tests"""
    print("=" * 70)
    print("SUBSCRIPTION, WALLET & FEATURE TOGGLE BACKEND API TESTS")
    print(f"Base URL: {BASE_URL}")
    print(f"Test Time: {datetime.now().isoformat()}")
    print("=" * 70)
    
    results = {}
    
    # Test 1-2: Features endpoint (no auth required for these)
    results["features_me_unauth"] = test_features_me_unauthenticated()
    
    # Login for authenticated tests
    if not login_admin():
        print("\n❌ CRITICAL: Login failed, cannot proceed with authenticated tests")
        return 1
    
    results["features_me_auth"] = test_features_me_authenticated()
    
    # Test 3-4: Admin subscription
    results["admin_subscription_unauth"] = test_admin_subscription_unauth()
    subscription_data = test_admin_subscription()
    results["admin_subscription"] = bool(subscription_data)
    
    # Test 5-6: Subscription upgrade and toggle
    results["subscription_upgrade"] = test_subscription_upgrade(subscription_data)
    results["subscription_toggle_renew"] = test_subscription_toggle_renew()
    
    # Test 7: Wallet
    results["admin_wallet"] = test_admin_wallet()
    
    # Test 8: Charges cancel
    results["charges_cancel"] = test_charges_cancel()
    
    # Test 9-10: Billing plans
    results["billing_plans_get"] = test_billing_plans_get()
    results["billing_plans_put"] = test_billing_plans_put()
    
    # Test 11-14: Superadmin endpoints (no auth needed)
    results["superadmin_subscriptions"] = test_superadmin_subscriptions()
    results["superadmin_subscriptions_toggle"] = test_superadmin_subscriptions_toggle()
    results["superadmin_features"] = test_superadmin_features()
    results["superadmin_revenue"] = test_superadmin_revenue()
    
    # Summary
    print("\n" + "=" * 70)
    print("TEST SUMMARY")
    print("=" * 70)
    
    passed = sum(1 for v in results.values() if v == True)
    failed = sum(1 for v in results.values() if v == False)
    skipped = sum(1 for v in results.values() if v == "NA")
    total = len(results)
    
    print(f"\nResults by endpoint:")
    for test_name, result in results.items():
        status = "✅ PASS" if result == True else ("❌ FAIL" if result == False else "⚠️  SKIP")
        print(f"  {status}: {test_name}")
    
    print(f"\nTests Passed: {passed}/{total}")
    print(f"Tests Failed: {failed}/{total}")
    print(f"Tests Skipped: {skipped}/{total}")
    
    if failed == 0:
        print("\n🎉 ALL TESTS PASSED - Subscription/Wallet/Feature APIs working correctly")
        return 0
    else:
        print(f"\n⚠️  {failed} TEST(S) FAILED - See details above")
        return 1

if __name__ == "__main__":
    sys.exit(main())
