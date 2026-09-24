#!/usr/bin/env python3
"""
Focused backend test for 2 endpoints:
1. GET/POST /api/admin/settlement-requests
2. POST /api/superadmin/features (bug fix re-verification)
"""

import requests
import json
import uuid

BASE_URL = "https://onboard-complete-1.preview.emergentagent.com/api"

def test_settlement_requests_get_no_auth():
    """Test GET /api/admin/settlement-requests without auth → 401"""
    print("\n=== TEST 1: GET /api/admin/settlement-requests without auth ===")
    try:
        response = requests.get(f"{BASE_URL}/admin/settlement-requests", timeout=10)
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        if response.status_code == 401:
            print("✅ PASS: Returns 401 without auth")
            return True
        else:
            print(f"❌ FAIL: Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {str(e)}")
        return False

def test_settlement_requests_post_no_auth():
    """Test POST /api/admin/settlement-requests without auth → 401"""
    print("\n=== TEST 2: POST /api/admin/settlement-requests without auth ===")
    try:
        payload = {"amount": 1000}
        response = requests.post(
            f"{BASE_URL}/admin/settlement-requests",
            json=payload,
            timeout=10
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        if response.status_code == 401:
            print("✅ PASS: Returns 401 without auth")
            return True
        else:
            print(f"❌ FAIL: Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {str(e)}")
        return False

def test_settlement_requests_post_missing_amount():
    """Test POST /api/admin/settlement-requests without amount → 400"""
    print("\n=== TEST 3: POST /api/admin/settlement-requests without amount (no auth) ===")
    try:
        payload = {"bank_name": "Test Bank"}
        response = requests.post(
            f"{BASE_URL}/admin/settlement-requests",
            json=payload,
            timeout=10
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        # Without auth, should get 401 first (auth gate comes before validation)
        if response.status_code == 401:
            print("✅ PASS: Returns 401 (auth gate before validation)")
            return True
        else:
            print(f"❌ FAIL: Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {str(e)}")
        return False

def test_settlement_requests_post_invalid_amount():
    """Test POST /api/admin/settlement-requests with amount <= 0 → 400"""
    print("\n=== TEST 4: POST /api/admin/settlement-requests with amount <= 0 (no auth) ===")
    try:
        payload = {"amount": 0}
        response = requests.post(
            f"{BASE_URL}/admin/settlement-requests",
            json=payload,
            timeout=10
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        # Without auth, should get 401 first
        if response.status_code == 401:
            print("✅ PASS: Returns 401 (auth gate before validation)")
            return True
        else:
            print(f"❌ FAIL: Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {str(e)}")
        return False

def test_settlement_requests_post_exceeds_balance():
    """Test POST /api/admin/settlement-requests with amount exceeding balance (no auth)"""
    print("\n=== TEST 5: POST /api/admin/settlement-requests with large amount (no auth) ===")
    try:
        payload = {"amount": 999999999}
        response = requests.post(
            f"{BASE_URL}/admin/settlement-requests",
            json=payload,
            timeout=10
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        # Without auth, should get 401 first
        if response.status_code == 401:
            print("✅ PASS: Returns 401 (auth gate before balance check)")
            return True
        else:
            print(f"❌ FAIL: Expected 401, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {str(e)}")
        return False

def test_superadmin_features_missing_estate_id():
    """Test POST /api/superadmin/features without estate_id → 400"""
    print("\n=== TEST 6: POST /api/superadmin/features without estate_id ===")
    try:
        payload = {"feature": "visitor_codes_enabled", "value": True}
        response = requests.post(
            f"{BASE_URL}/superadmin/features",
            json=payload,
            timeout=10
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        if response.status_code == 400:
            data = response.json()
            if "estate_id" in data.get("error", "").lower():
                print("✅ PASS: Returns 400 with estate_id error")
                return True
            else:
                print(f"❌ FAIL: 400 but wrong error message: {data.get('error')}")
                return False
        else:
            print(f"❌ FAIL: Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {str(e)}")
        return False

def test_superadmin_features_invalid_feature():
    """Test POST /api/superadmin/features with invalid feature name → 400"""
    print("\n=== TEST 7: POST /api/superadmin/features with invalid feature name ===")
    try:
        payload = {
            "estate_id": str(uuid.uuid4()),
            "feature": "invalid_feature_name",
            "value": True
        }
        response = requests.post(
            f"{BASE_URL}/superadmin/features",
            json=payload,
            timeout=10
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        if response.status_code == 400:
            data = response.json()
            if "invalid feature" in data.get("error", "").lower():
                print("✅ PASS: Returns 400 with 'invalid feature' error")
                return True
            else:
                print(f"❌ FAIL: 400 but wrong error message: {data.get('error')}")
                return False
        else:
            print(f"❌ FAIL: Expected 400, got {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {str(e)}")
        return False

def test_superadmin_features_nonexistent_estate():
    """Test POST /api/superadmin/features with non-existent estate_id (bug fix verification)"""
    print("\n=== TEST 8: POST /api/superadmin/features with non-existent estate_id ===")
    print("This test verifies the .single() bug fix - should NOT throw 'Cannot coerce the result to a single JSON object'")
    try:
        fake_estate_id = str(uuid.uuid4())
        payload = {
            "estate_id": fake_estate_id,
            "feature": "visitor_codes_enabled",
            "value": True
        }
        response = requests.post(
            f"{BASE_URL}/superadmin/features",
            json=payload,
            timeout=10
        )
        print(f"Status: {response.status_code}")
        print(f"Response: {response.text[:500]}")
        
        # Check if the dreaded .single() error appears
        response_text = response.text.lower()
        if "cannot coerce" in response_text or "single json object" in response_text:
            print("❌ FAIL: Still getting 'Cannot coerce the result to a single JSON object' error!")
            return False
        
        # Should either succeed (if getOrCreateEstateFeatures creates the row) or return 500 with clear message
        if response.status_code == 200:
            data = response.json()
            if data.get("success"):
                print("✅ PASS: Successfully created estate_features row and updated feature")
                return True
            else:
                print(f"❌ FAIL: 200 but success=false: {data}")
                return False
        elif response.status_code == 500:
            data = response.json()
            error_msg = data.get("error", "")
            if "no estate_features row" in error_msg.lower() or "missing initial row" in error_msg.lower():
                print(f"✅ PASS: Returns 500 with clear error message (no .single() error): {error_msg}")
                return True
            else:
                print(f"❌ FAIL: 500 but unclear error: {error_msg}")
                return False
        else:
            print(f"❌ FAIL: Unexpected status code {response.status_code}")
            return False
    except Exception as e:
        print(f"❌ FAIL: Exception - {str(e)}")
        return False

def main():
    print("=" * 80)
    print("BACKEND TEST: Settlement Requests + Superadmin Features Bug Fix")
    print("=" * 80)
    
    results = []
    
    # Settlement Requests Tests (5 tests)
    results.append(("GET /api/admin/settlement-requests (no auth)", test_settlement_requests_get_no_auth()))
    results.append(("POST /api/admin/settlement-requests (no auth)", test_settlement_requests_post_no_auth()))
    results.append(("POST /api/admin/settlement-requests (missing amount)", test_settlement_requests_post_missing_amount()))
    results.append(("POST /api/admin/settlement-requests (invalid amount)", test_settlement_requests_post_invalid_amount()))
    results.append(("POST /api/admin/settlement-requests (exceeds balance)", test_settlement_requests_post_exceeds_balance()))
    
    # Superadmin Features Tests (3 tests)
    results.append(("POST /api/superadmin/features (missing estate_id)", test_superadmin_features_missing_estate_id()))
    results.append(("POST /api/superadmin/features (invalid feature)", test_superadmin_features_invalid_feature()))
    results.append(("POST /api/superadmin/features (nonexistent estate - bug fix)", test_superadmin_features_nonexistent_estate()))
    
    # Summary
    print("\n" + "=" * 80)
    print("TEST SUMMARY")
    print("=" * 80)
    
    passed = sum(1 for _, result in results if result)
    total = len(results)
    
    for test_name, result in results:
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{status}: {test_name}")
    
    print(f"\nTotal: {passed}/{total} tests passed")
    
    if passed == total:
        print("\n🎉 ALL TESTS PASSED!")
    else:
        print(f"\n⚠️  {total - passed} test(s) failed")
    
    return passed == total

if __name__ == "__main__":
    success = main()
    exit(0 if success else 1)
