#!/usr/bin/env python3
"""
Backend API Sanity Check Test
Quick verification of critical endpoints after frontend-only changes
"""

import requests
import json
import sys
from datetime import datetime

# Base URL from environment - try localhost first since service is running locally
BASE_URL = "http://localhost:3000/api"

def test_email_endpoint():
    """Test GET /api/test-email?email=edwardzada7@gmail.com - should return success"""
    print("\n=== Testing GET /api/test-email ===")
    
    try:
        url = f"{BASE_URL}/test-email"
        params = {"email": "edwardzada7@gmail.com"}
        
        print(f"Making request to: {url}")
        print(f"Parameters: {params}")
        
        response = requests.get(url, params=params, timeout=30)
        
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get("success") == True:
                print("✅ PASS: Email endpoint working correctly")
                return True
            else:
                print("❌ FAIL: Email endpoint returned success=false")
                return False
        else:
            print(f"❌ FAIL: Email endpoint returned status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ ERROR: Email endpoint test failed with exception: {str(e)}")
        return False

def test_superadmin_requests():
    """Test GET /api/superadmin/requests - should return a response"""
    print("\n=== Testing GET /api/superadmin/requests ===")
    
    try:
        url = f"{BASE_URL}/superadmin/requests"
        
        print(f"Making request to: {url}")
        
        response = requests.get(url, timeout=30)
        
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text[:500]}...")  # First 500 chars
        
        if response.status_code == 200:
            data = response.json()
            # Handle both direct array and object with requests property
            if isinstance(data, list):
                print(f"✅ PASS: Superadmin requests endpoint working correctly (returned {len(data)} requests)")
                return True
            elif isinstance(data, dict) and 'requests' in data and isinstance(data['requests'], list):
                print(f"✅ PASS: Superadmin requests endpoint working correctly (returned {len(data['requests'])} requests)")
                return True
            else:
                print("❌ FAIL: Superadmin requests endpoint didn't return array or requests object")
                return False
        else:
            print(f"❌ FAIL: Superadmin requests endpoint returned status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ ERROR: Superadmin requests test failed with exception: {str(e)}")
        return False

def test_estate_requests_validation():
    """Test POST /api/estate-requests with empty body - should return 400"""
    print("\n=== Testing POST /api/estate-requests (validation) ===")
    
    try:
        url = f"{BASE_URL}/estate-requests"
        
        print(f"Making request to: {url}")
        print("Body: {} (empty)")
        
        response = requests.post(url, json={}, timeout=30)
        
        print(f"Status Code: {response.status_code}")
        print(f"Response: {response.text}")
        
        if response.status_code == 400:
            print("✅ PASS: Estate requests validation working correctly (returned 400 for empty body)")
            return True
        else:
            print(f"❌ FAIL: Estate requests validation returned status {response.status_code} instead of 400")
            return False
            
    except Exception as e:
        print(f"❌ ERROR: Estate requests validation test failed with exception: {str(e)}")
        return False

def main():
    """Run all sanity check tests"""
    print("=" * 60)
    print("BACKEND API SANITY CHECK")
    print("Testing critical endpoints after frontend-only changes")
    print(f"Base URL: {BASE_URL}")
    print(f"Test Time: {datetime.now().isoformat()}")
    print("=" * 60)
    
    results = []
    
    # Test 1: Email endpoint
    results.append(test_email_endpoint())
    
    # Test 2: Superadmin requests
    results.append(test_superadmin_requests())
    
    # Test 3: Estate requests validation
    results.append(test_estate_requests_validation())
    
    # Summary
    print("\n" + "=" * 60)
    print("SANITY CHECK SUMMARY")
    print("=" * 60)
    
    passed = sum(results)
    total = len(results)
    
    print(f"Tests Passed: {passed}/{total}")
    
    if passed == total:
        print("🎉 ALL TESTS PASSED - Backend APIs working correctly after frontend changes")
        return 0
    else:
        print("⚠️  SOME TESTS FAILED - Backend may have issues")
        return 1

if __name__ == "__main__":
    sys.exit(main())