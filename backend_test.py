#!/usr/bin/env python3
"""
ElectronyOS Backend API Testing Script
Tests all backend endpoints against the production URL
"""

import requests
import json
import uuid
import time
from datetime import datetime

# Configuration
BASE_URL = "https://onboard-complete-1.preview.emergentagent.com/api"
SANDBOX_EMAIL = "edwardzada7@gmail.com"  # Only email that can receive emails in Resend sandbox
TEST_EMAIL_DOMAIN = "example.com"

def log_test(test_name, status, details=""):
    """Log test results with timestamp"""
    timestamp = datetime.now().strftime("%H:%M:%S")
    status_symbol = "✅" if status == "PASS" else "❌" if status == "FAIL" else "⚠️"
    print(f"[{timestamp}] {status_symbol} {test_name}")
    if details:
        print(f"    {details}")
    print()

def test_get_test_email():
    """Test GET /api/test-email endpoint"""
    print("=" * 60)
    print("TESTING: GET /api/test-email")
    print("=" * 60)
    
    try:
        # Test 1: Valid email (sandbox email)
        url = f"{BASE_URL}/test-email?email={SANDBOX_EMAIL}"
        response = requests.get(url, timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success') and data.get('details', {}).get('result', {}).get('messageId'):
                log_test("GET /api/test-email with sandbox email", "PASS", 
                        f"Email sent successfully. MessageId: {data['details']['result']['messageId']}")
            else:
                log_test("GET /api/test-email with sandbox email", "FAIL", 
                        f"Success=false or no messageId. Response: {data}")
        else:
            log_test("GET /api/test-email with sandbox email", "FAIL", 
                    f"Status: {response.status_code}, Response: {response.text}")
        
        # Test 2: Missing email parameter
        url = f"{BASE_URL}/test-email"
        response = requests.get(url, timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'email' in data.get('error', '').lower():
                log_test("GET /api/test-email without email param", "PASS", 
                        f"Correctly returned 400: {data['error']}")
            else:
                log_test("GET /api/test-email without email param", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("GET /api/test-email without email param", "FAIL", 
                    f"Expected 400, got {response.status_code}")
        
        # Test 3: Non-sandbox email (should fail in sandbox mode)
        non_sandbox_email = f"test-{uuid.uuid4().hex[:8]}@{TEST_EMAIL_DOMAIN}"
        url = f"{BASE_URL}/test-email?email={non_sandbox_email}"
        response = requests.get(url, timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            if not data.get('success'):
                log_test("GET /api/test-email with non-sandbox email", "PASS", 
                        f"Correctly failed for non-sandbox email: {data.get('message', '')}")
            else:
                log_test("GET /api/test-email with non-sandbox email", "FAIL", 
                        f"Should have failed for non-sandbox email but succeeded")
        else:
            log_test("GET /api/test-email with non-sandbox email", "FAIL", 
                    f"Unexpected status: {response.status_code}")
            
    except Exception as e:
        log_test("GET /api/test-email", "FAIL", f"Exception: {str(e)}")

def test_post_test_email():
    """Test POST /api/test-email endpoint"""
    print("=" * 60)
    print("TESTING: POST /api/test-email")
    print("=" * 60)
    
    try:
        # Test 1: Valid POST with sandbox email
        payload = {"email": SANDBOX_EMAIL}
        response = requests.post(f"{BASE_URL}/test-email", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                log_test("POST /api/test-email with sandbox email", "PASS", 
                        f"Email sent successfully: {data.get('message', '')}")
            else:
                log_test("POST /api/test-email with sandbox email", "FAIL", 
                        f"Success=false: {data}")
        else:
            log_test("POST /api/test-email with sandbox email", "FAIL", 
                    f"Status: {response.status_code}, Response: {response.text}")
        
        # Test 2: Missing email in body
        payload = {}
        response = requests.post(f"{BASE_URL}/test-email", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'email' in data.get('error', '').lower():
                log_test("POST /api/test-email without email", "PASS", 
                        f"Correctly returned 400: {data['error']}")
            else:
                log_test("POST /api/test-email without email", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/test-email without email", "FAIL", 
                    f"Expected 400, got {response.status_code}")
            
    except Exception as e:
        log_test("POST /api/test-email", "FAIL", f"Exception: {str(e)}")

def test_get_superadmin_requests():
    """Test GET /api/superadmin/requests endpoint"""
    print("=" * 60)
    print("TESTING: GET /api/superadmin/requests")
    print("=" * 60)
    
    try:
        response = requests.get(f"{BASE_URL}/superadmin/requests", timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            if 'requests' in data and isinstance(data['requests'], list):
                # Check for no-cache headers
                cache_control = response.headers.get('Cache-Control', '')
                if 'no-cache' in cache_control or 'no-store' in cache_control:
                    log_test("GET /api/superadmin/requests", "PASS", 
                            f"Returned {len(data['requests'])} requests with no-cache headers")
                else:
                    log_test("GET /api/superadmin/requests", "PASS", 
                            f"Returned {len(data['requests'])} requests (no-cache headers missing)")
            else:
                log_test("GET /api/superadmin/requests", "FAIL", 
                        f"Invalid response format: {data}")
        else:
            log_test("GET /api/superadmin/requests", "FAIL", 
                    f"Status: {response.status_code}, Response: {response.text}")
            
    except Exception as e:
        log_test("GET /api/superadmin/requests", "FAIL", f"Exception: {str(e)}")

def test_post_estate_requests():
    """Test POST /api/estate-requests endpoint"""
    print("=" * 60)
    print("TESTING: POST /api/estate-requests")
    print("=" * 60)
    
    try:
        # Test 1: Valid estate request
        unique_email = f"test-estate-{uuid.uuid4().hex[:8]}@{TEST_EMAIL_DOMAIN}"
        payload = {
            "estate_name": "Test Estate Manor",
            "email": unique_email,
            "phone": "1234567890"
        }
        
        response = requests.post(f"{BASE_URL}/estate-requests", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                log_test("POST /api/estate-requests (valid)", "PASS", 
                        f"Estate request created: {data.get('message', '')}")
                return unique_email  # Return for use in approve/reject tests
            else:
                log_test("POST /api/estate-requests (valid)", "FAIL", 
                        f"Success=false: {data}")
        else:
            log_test("POST /api/estate-requests (valid)", "FAIL", 
                    f"Status: {response.status_code}, Response: {response.text}")
        
        # Test 2: Missing required fields
        payload = {"estate_name": "Test Estate"}  # Missing email and phone
        response = requests.post(f"{BASE_URL}/estate-requests", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'email' in data.get('error', '').lower():
                log_test("POST /api/estate-requests (missing fields)", "PASS", 
                        f"Correctly rejected missing fields: {data['error']}")
            else:
                log_test("POST /api/estate-requests (missing fields)", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/estate-requests (missing fields)", "FAIL", 
                    f"Expected 400, got {response.status_code}")
        
        # Test 3: Duplicate email (use the same email again)
        payload = {
            "estate_name": "Another Estate",
            "email": unique_email,  # Same email as before
            "phone": "9876543210"
        }
        
        response = requests.post(f"{BASE_URL}/estate-requests", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 409:
            data = response.json()
            if 'already exists' in data.get('error', '').lower():
                log_test("POST /api/estate-requests (duplicate email)", "PASS", 
                        f"Correctly rejected duplicate: {data['error']}")
            else:
                log_test("POST /api/estate-requests (duplicate email)", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/estate-requests (duplicate email)", "FAIL", 
                    f"Expected 409, got {response.status_code}")
        
        return unique_email
        
    except Exception as e:
        log_test("POST /api/estate-requests", "FAIL", f"Exception: {str(e)}")
        return None

def get_pending_request_id():
    """Helper function to get a pending request ID for approve/reject tests"""
    try:
        response = requests.get(f"{BASE_URL}/superadmin/requests", timeout=30)
        if response.status_code == 200:
            data = response.json()
            requests_list = data.get('requests', [])
            
            # Find a pending request
            for req in requests_list:
                if req.get('status') == 'pending':
                    return req.get('id')
            
            # If no pending requests, create one
            unique_email = f"test-approve-{uuid.uuid4().hex[:8]}@{TEST_EMAIL_DOMAIN}"
            payload = {
                "estate_name": "Test Estate for Approval",
                "email": unique_email,
                "phone": "1234567890"
            }
            
            create_response = requests.post(f"{BASE_URL}/estate-requests", 
                                          json=payload, 
                                          headers={'Content-Type': 'application/json'},
                                          timeout=30)
            
            if create_response.status_code == 200:
                # Get the newly created request
                time.sleep(1)  # Brief delay
                response = requests.get(f"{BASE_URL}/superadmin/requests", timeout=30)
                if response.status_code == 200:
                    data = response.json()
                    requests_list = data.get('requests', [])
                    for req in requests_list:
                        if req.get('email') == unique_email and req.get('status') == 'pending':
                            return req.get('id')
        
        return None
    except Exception as e:
        print(f"Error getting pending request ID: {e}")
        return None

def test_post_superadmin_approve():
    """Test POST /api/superadmin/requests/approve endpoint"""
    print("=" * 60)
    print("TESTING: POST /api/superadmin/requests/approve")
    print("=" * 60)
    
    try:
        # Get a pending request ID
        request_id = get_pending_request_id()
        
        if not request_id:
            log_test("POST /api/superadmin/requests/approve", "FAIL", 
                    "Could not find or create a pending request to approve")
            return
        
        # Test 1: Valid approval
        payload = {
            "request_id": request_id,
            "password": "test123456"
        }
        
        response = requests.post(f"{BASE_URL}/superadmin/requests/approve", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            required_fields = ['success', 'user_id', 'estate_id', 'email_sent', 'email_error']
            missing_fields = [field for field in required_fields if field not in data]
            
            if data.get('success') and not missing_fields:
                log_test("POST /api/superadmin/requests/approve (valid)", "PASS", 
                        f"Approval successful. Email sent: {data.get('email_sent')}")
            else:
                log_test("POST /api/superadmin/requests/approve (valid)", "FAIL", 
                        f"Missing fields: {missing_fields} or success=false. Response: {data}")
        else:
            log_test("POST /api/superadmin/requests/approve (valid)", "FAIL", 
                    f"Status: {response.status_code}, Response: {response.text}")
        
        # Test 2: Missing request_id
        payload = {"password": "test123456"}
        response = requests.post(f"{BASE_URL}/superadmin/requests/approve", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'request' in data.get('error', '').lower():
                log_test("POST /api/superadmin/requests/approve (missing request_id)", "PASS", 
                        f"Correctly rejected: {data['error']}")
            else:
                log_test("POST /api/superadmin/requests/approve (missing request_id)", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/superadmin/requests/approve (missing request_id)", "FAIL", 
                    f"Expected 400, got {response.status_code}")
        
        # Test 3: Short password
        payload = {
            "request_id": "dummy-id",
            "password": "123"  # Too short
        }
        response = requests.post(f"{BASE_URL}/superadmin/requests/approve", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'password' in data.get('error', '').lower() and '6' in data.get('error', ''):
                log_test("POST /api/superadmin/requests/approve (short password)", "PASS", 
                        f"Correctly rejected short password: {data['error']}")
            else:
                log_test("POST /api/superadmin/requests/approve (short password)", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/superadmin/requests/approve (short password)", "FAIL", 
                    f"Expected 400, got {response.status_code}")
            
    except Exception as e:
        log_test("POST /api/superadmin/requests/approve", "FAIL", f"Exception: {str(e)}")

def test_post_superadmin_reject():
    """Test POST /api/superadmin/requests/reject endpoint"""
    print("=" * 60)
    print("TESTING: POST /api/superadmin/requests/reject")
    print("=" * 60)
    
    try:
        # Get a pending request ID
        request_id = get_pending_request_id()
        
        if not request_id:
            log_test("POST /api/superadmin/requests/reject", "FAIL", 
                    "Could not find or create a pending request to reject")
            return
        
        # Test 1: Valid rejection
        payload = {"request_id": request_id}
        
        response = requests.post(f"{BASE_URL}/superadmin/requests/reject", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                log_test("POST /api/superadmin/requests/reject (valid)", "PASS", 
                        f"Rejection successful: {data.get('message', '')}")
            else:
                log_test("POST /api/superadmin/requests/reject (valid)", "FAIL", 
                        f"Success=false: {data}")
        else:
            log_test("POST /api/superadmin/requests/reject (valid)", "FAIL", 
                    f"Status: {response.status_code}, Response: {response.text}")
        
        # Test 2: Missing request_id
        payload = {}
        response = requests.post(f"{BASE_URL}/superadmin/requests/reject", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'request' in data.get('error', '').lower():
                log_test("POST /api/superadmin/requests/reject (missing request_id)", "PASS", 
                        f"Correctly rejected: {data['error']}")
            else:
                log_test("POST /api/superadmin/requests/reject (missing request_id)", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/superadmin/requests/reject (missing request_id)", "FAIL", 
                    f"Expected 400, got {response.status_code}")
        
        # Test 3: Try to reject the same request again (should fail - non-pending)
        if request_id:
            payload = {"request_id": request_id}
            response = requests.post(f"{BASE_URL}/superadmin/requests/reject", 
                                   json=payload, 
                                   headers={'Content-Type': 'application/json'},
                                   timeout=30)
            
            if response.status_code == 409:
                data = response.json()
                if 'cannot reject' in data.get('error', '').lower():
                    log_test("POST /api/superadmin/requests/reject (non-pending)", "PASS", 
                            f"Correctly rejected non-pending request: {data['error']}")
                else:
                    log_test("POST /api/superadmin/requests/reject (non-pending)", "FAIL", 
                            f"Wrong error message: {data}")
            else:
                log_test("POST /api/superadmin/requests/reject (non-pending)", "FAIL", 
                        f"Expected 409, got {response.status_code}")
            
    except Exception as e:
        log_test("POST /api/superadmin/requests/reject", "FAIL", f"Exception: {str(e)}")

def test_post_admin_users():
    """Test POST /api/admin/users endpoint"""
    print("=" * 60)
    print("TESTING: POST /api/admin/users")
    print("=" * 60)
    
    try:
        # Test 1: Valid user creation (resident)
        unique_email = f"test-user-{uuid.uuid4().hex[:8]}@{TEST_EMAIL_DOMAIN}"
        payload = {
            "email": unique_email,
            "password": "test123456",
            "full_name": "Test User Resident",
            "role": "resident",
            "estate_id": str(uuid.uuid4()),  # Valid UUID format
            "house_number": "A1"
        }
        
        response = requests.post(f"{BASE_URL}/admin/users", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            required_fields = ['success', 'user_id', 'email_sent', 'email_error']
            missing_fields = [field for field in required_fields if field not in data]
            
            if data.get('success') and not missing_fields:
                log_test("POST /api/admin/users (valid resident)", "PASS", 
                        f"User created successfully. Email sent: {data.get('email_sent')}")
            else:
                log_test("POST /api/admin/users (valid resident)", "FAIL", 
                        f"Missing fields: {missing_fields} or success=false. Response: {data}")
        else:
            log_test("POST /api/admin/users (valid resident)", "FAIL", 
                    f"Status: {response.status_code}, Response: {response.text}")
        
        # Test 2: Valid user creation (security)
        unique_email = f"test-security-{uuid.uuid4().hex[:8]}@{TEST_EMAIL_DOMAIN}"
        payload = {
            "email": unique_email,
            "password": "test123456",
            "full_name": "Test Security Guard",
            "role": "security",
            "estate_id": str(uuid.uuid4())
        }
        
        response = requests.post(f"{BASE_URL}/admin/users", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 200:
            data = response.json()
            if data.get('success'):
                log_test("POST /api/admin/users (valid security)", "PASS", 
                        f"Security user created successfully")
            else:
                log_test("POST /api/admin/users (valid security)", "FAIL", 
                        f"Success=false: {data}")
        else:
            log_test("POST /api/admin/users (valid security)", "FAIL", 
                    f"Status: {response.status_code}, Response: {response.text}")
        
        # Test 3: Missing required fields
        payload = {"email": "test@example.com"}  # Missing other required fields
        response = requests.post(f"{BASE_URL}/admin/users", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'missing' in data.get('error', '').lower():
                log_test("POST /api/admin/users (missing fields)", "PASS", 
                        f"Correctly rejected missing fields: {data['error']}")
            else:
                log_test("POST /api/admin/users (missing fields)", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/admin/users (missing fields)", "FAIL", 
                    f"Expected 400, got {response.status_code}")
        
        # Test 4: Short password
        payload = {
            "email": "test@example.com",
            "password": "123",  # Too short
            "full_name": "Test User",
            "role": "resident",
            "estate_id": str(uuid.uuid4()),
            "house_number": "A1"
        }
        response = requests.post(f"{BASE_URL}/admin/users", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'password' in data.get('error', '').lower() and '6' in data.get('error', ''):
                log_test("POST /api/admin/users (short password)", "PASS", 
                        f"Correctly rejected short password: {data['error']}")
            else:
                log_test("POST /api/admin/users (short password)", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/admin/users (short password)", "FAIL", 
                    f"Expected 400, got {response.status_code}")
        
        # Test 5: Invalid role
        payload = {
            "email": "test@example.com",
            "password": "test123456",
            "full_name": "Test User",
            "role": "invalid_role",
            "estate_id": str(uuid.uuid4()),
            "house_number": "A1"
        }
        response = requests.post(f"{BASE_URL}/admin/users", 
                               json=payload, 
                               headers={'Content-Type': 'application/json'},
                               timeout=30)
        
        if response.status_code == 400:
            data = response.json()
            if 'invalid role' in data.get('error', '').lower():
                log_test("POST /api/admin/users (invalid role)", "PASS", 
                        f"Correctly rejected invalid role: {data['error']}")
            else:
                log_test("POST /api/admin/users (invalid role)", "FAIL", 
                        f"Wrong error message: {data}")
        else:
            log_test("POST /api/admin/users (invalid role)", "FAIL", 
                    f"Expected 400, got {response.status_code}")
            
    except Exception as e:
        log_test("POST /api/admin/users", "FAIL", f"Exception: {str(e)}")

def main():
    """Run all backend tests"""
    print("🚀 Starting ElectronyOS Backend API Tests")
    print(f"🌐 Testing against: {BASE_URL}")
    print(f"📧 Sandbox email: {SANDBOX_EMAIL}")
    print("=" * 80)
    
    # Run all tests
    test_get_test_email()
    test_post_test_email()
    test_get_superadmin_requests()
    test_post_estate_requests()
    test_post_superadmin_approve()
    test_post_superadmin_reject()
    test_post_admin_users()
    
    print("=" * 80)
    print("🏁 Backend API Testing Complete")
    print("=" * 80)

if __name__ == "__main__":
    main()