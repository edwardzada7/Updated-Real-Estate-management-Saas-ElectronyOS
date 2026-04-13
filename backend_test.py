#!/usr/bin/env python3
"""
Backend Authentication Flow Tests for Supabase Real Estate Management App
Tests middleware behavior, auth callback, and protected routes
"""

import requests
import sys
import time
from urllib.parse import urljoin, urlparse, parse_qs

# Test configuration
BASE_URL = "https://supabase-dashboard.preview.emergentagent.com"
TIMEOUT = 10

def test_middleware_protected_routes():
    """Test that protected routes redirect unauthenticated users to login"""
    print("\n=== Testing Middleware Protected Routes ===")
    
    protected_routes = [
        "/admin/dashboard",
        "/resident/dashboard", 
        "/security/scan"
    ]
    
    results = []
    
    for route in protected_routes:
        try:
            url = urljoin(BASE_URL, route)
            print(f"Testing protected route: {url}")
            
            # Test without authentication - should redirect to login
            response = requests.get(url, allow_redirects=False, timeout=TIMEOUT)
            
            if response.status_code in [301, 302, 307, 308]:
                location = response.headers.get('location', '')
                print(f"✅ {route} redirects to: {location}")
                
                # Check if redirects to login
                if '/login' in location:
                    results.append(True)
                    print(f"✅ Correctly redirects to login")
                else:
                    results.append(False)
                    print(f"❌ Does not redirect to login: {location}")
            else:
                print(f"❌ {route} returned {response.status_code}, expected redirect")
                results.append(False)
                
        except Exception as e:
            print(f"❌ Error testing {route}: {e}")
            results.append(False)
    
    return all(results)

def test_resident_registration_blocked():
    """Test that /register/resident is blocked and redirects to /register"""
    print("\n=== Testing Resident Registration Blocked ===")
    
    try:
        url = urljoin(BASE_URL, "/register/resident")
        print(f"Testing blocked route: {url}")
        
        response = requests.get(url, allow_redirects=False, timeout=TIMEOUT)
        
        if response.status_code in [301, 302, 307, 308]:
            location = response.headers.get('location', '')
            print(f"✅ /register/resident redirects to: {location}")
            
            # Check if redirects to /register
            if location.endswith('/register') or '/register' in location:
                print(f"✅ Correctly redirects to /register")
                return True
            else:
                print(f"❌ Does not redirect to /register: {location}")
                return False
        else:
            print(f"❌ /register/resident returned {response.status_code}, expected redirect")
            return False
            
    except Exception as e:
        print(f"❌ Error testing /register/resident: {e}")
        return False

def test_auth_callback_no_code():
    """Test auth callback route without code parameter"""
    print("\n=== Testing Auth Callback Without Code ===")
    
    try:
        url = urljoin(BASE_URL, "/auth/callback")
        print(f"Testing auth callback: {url}")
        
        response = requests.get(url, allow_redirects=False, timeout=TIMEOUT)
        
        if response.status_code in [301, 302, 307, 308]:
            location = response.headers.get('location', '')
            print(f"✅ Auth callback redirects to: {location}")
            
            # Should redirect to login with error
            if '/login' in location and 'error=' in location:
                print(f"✅ Correctly redirects to login with error")
                return True
            else:
                print(f"❌ Does not redirect to login with error: {location}")
                return False
        else:
            print(f"❌ Auth callback returned {response.status_code}, expected redirect")
            return False
            
    except Exception as e:
        print(f"❌ Error testing auth callback: {e}")
        return False

def test_register_page_content():
    """Test that register page shows only estate admin option"""
    print("\n=== Testing Register Page Content ===")
    
    try:
        url = urljoin(BASE_URL, "/register")
        print(f"Testing register page: {url}")
        
        response = requests.get(url, timeout=TIMEOUT)
        
        if response.status_code == 200:
            content = response.text.lower()
            
            # Should contain estate admin registration
            has_estate_admin = "estate admin registration" in content or "estate registration" in content
            
            # Should NOT contain resident registration button/link
            has_resident_option = "register as resident" in content or "resident registration" in content
            
            print(f"✅ Register page loaded successfully")
            print(f"Estate admin option present: {has_estate_admin}")
            print(f"Resident option present: {has_resident_option}")
            
            if has_estate_admin and not has_resident_option:
                print(f"✅ Register page correctly shows only estate admin option")
                return True
            else:
                print(f"❌ Register page content incorrect")
                return False
        else:
            print(f"❌ Register page returned {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing register page: {e}")
        return False

def test_login_page_error_params():
    """Test login page with error query parameters"""
    print("\n=== Testing Login Page Error Parameters ===")
    
    error_params = [
        "no-profile",
        "invalid-role", 
        "auth-code-error"
    ]
    
    results = []
    
    for error_param in error_params:
        try:
            url = urljoin(BASE_URL, f"/login?error={error_param}")
            print(f"Testing login with error: {url}")
            
            response = requests.get(url, timeout=TIMEOUT)
            
            if response.status_code == 200:
                print(f"✅ Login page with error={error_param} loaded successfully")
                results.append(True)
            else:
                print(f"❌ Login page with error={error_param} returned {response.status_code}")
                results.append(False)
                
        except Exception as e:
            print(f"❌ Error testing login with error={error_param}: {e}")
            results.append(False)
    
    return all(results)

def test_login_page_basic():
    """Test basic login page functionality"""
    print("\n=== Testing Basic Login Page ===")
    
    try:
        url = urljoin(BASE_URL, "/login")
        print(f"Testing login page: {url}")
        
        response = requests.get(url, timeout=TIMEOUT)
        
        if response.status_code == 200:
            print(f"✅ Login page loaded successfully")
            return True
        else:
            print(f"❌ Login page returned {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing login page: {e}")
        return False

def check_middleware_source_code():
    """Check middleware source code for correct implementation"""
    print("\n=== Checking Middleware Source Code ===")
    
    try:
        with open('/app/middleware.js', 'r') as f:
            content = f.read()
        
        # Check that there's no fallback to 'resident' role
        has_resident_fallback = "|| 'resident'" in content
        
        # Check that it signs out when profile is missing
        has_signout_on_missing_profile = "signOut()" in content and "no-profile" in content
        
        print(f"Has resident fallback (should be False): {has_resident_fallback}")
        print(f"Signs out on missing profile (should be True): {has_signout_on_missing_profile}")
        
        if not has_resident_fallback and has_signout_on_missing_profile:
            print("✅ Middleware implementation is correct")
            return True
        else:
            print("❌ Middleware implementation has issues")
            return False
            
    except Exception as e:
        print(f"❌ Error checking middleware source: {e}")
        return False

def check_login_source_code():
    """Check login page source code for correct implementation"""
    print("\n=== Checking Login Source Code ===")
    
    try:
        with open('/app/app/login/page.js', 'r') as f:
            content = f.read()
        
        # Check that it signs out when profile is missing
        has_signout_on_missing_profile = "signOut()" in content and "No profile found" in content
        
        # Check that it handles error params
        has_error_param_handling = "searchParams.get('error')" in content
        
        print(f"Signs out on missing profile (should be True): {has_signout_on_missing_profile}")
        print(f"Handles error params (should be True): {has_error_param_handling}")
        
        if has_signout_on_missing_profile and has_error_param_handling:
            print("✅ Login implementation is correct")
            return True
        else:
            print("❌ Login implementation has issues")
            return False
            
    except Exception as e:
        print(f"❌ Error checking login source: {e}")
        return False

def check_estate_registration_source_code():
    """Check estate registration source code for correct implementation"""
    print("\n=== Checking Estate Registration Source Code ===")
    
    try:
        with open('/app/app/register/estate/page.js', 'r') as f:
            content = f.read()
        
        # Check for duplicate estate name check
        has_duplicate_check = "existingEstate" in content and "estate name already exists" in content
        
        # Check for upsert with onConflict
        has_upsert_onconflict = "upsert" in content and "onConflict" in content
        
        print(f"Has duplicate estate check (should be True): {has_duplicate_check}")
        print(f"Uses upsert with onConflict (should be True): {has_upsert_onconflict}")
        
        if has_duplicate_check and has_upsert_onconflict:
            print("✅ Estate registration implementation is correct")
            return True
        else:
            print("❌ Estate registration implementation has issues")
            return False
            
    except Exception as e:
        print(f"❌ Error checking estate registration source: {e}")
        return False

def run_all_tests():
    """Run all backend authentication tests"""
    print("🚀 Starting Supabase Authentication Backend Tests")
    print(f"Base URL: {BASE_URL}")
    print("=" * 60)
    
    test_results = {}
    
    # Test middleware behavior
    test_results['middleware_protected_routes'] = test_middleware_protected_routes()
    test_results['resident_registration_blocked'] = test_resident_registration_blocked()
    
    # Test auth callback
    test_results['auth_callback_no_code'] = test_auth_callback_no_code()
    
    # Test page content
    test_results['register_page_content'] = test_register_page_content()
    test_results['login_page_basic'] = test_login_page_basic()
    test_results['login_page_error_params'] = test_login_page_error_params()
    
    # Test source code implementation
    test_results['middleware_source_code'] = check_middleware_source_code()
    test_results['login_source_code'] = check_login_source_code()
    test_results['estate_registration_source_code'] = check_estate_registration_source_code()
    
    # Summary
    print("\n" + "=" * 60)
    print("🏁 TEST SUMMARY")
    print("=" * 60)
    
    passed = 0
    total = len(test_results)
    
    for test_name, result in test_results.items():
        status = "✅ PASS" if result else "❌ FAIL"
        print(f"{test_name}: {status}")
        if result:
            passed += 1
    
    print(f"\nOverall: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 All tests passed!")
        return True
    else:
        print("⚠️  Some tests failed!")
        return False

if __name__ == "__main__":
    success = run_all_tests()
    sys.exit(0 if success else 1)