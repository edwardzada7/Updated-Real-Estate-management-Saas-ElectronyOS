#!/usr/bin/env python3
"""
Backend API Testing for Superadmin Estate Requests Management
Tests all API endpoints for estate request management system using Supabase backend.
"""

import requests
import json
import uuid
import time
from datetime import datetime

# Configuration
BASE_URL = "http://localhost:3000"
API_BASE = f"{BASE_URL}/api"

class EstateRequestsAPITester:
    def __init__(self):
        self.test_results = []
        self.test_request_id = None
        self.test_email = f"test_{uuid.uuid4().hex[:8]}@example.com"
        
    def log_result(self, test_name, success, details="", response_data=None):
        """Log test result"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat(),
            "response_data": response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name}")
        if details:
            print(f"   Details: {details}")
        if not success and response_data:
            print(f"   Response: {response_data}")
        print()

    def test_public_estate_request_submission(self):
        """Test POST /api/estate-requests - Submit new access request"""
        print("=== Testing Public Estate Request Submission ===")
        
        # Test 1: Valid request submission
        try:
            payload = {
                "estate_name": "Sunset Gardens Estate",
                "email": self.test_email,
                "phone": "+234-801-234-5678"
            }
            
            response = requests.post(f"{API_BASE}/estate-requests", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_result("Submit valid estate request", True, 
                                  f"Request submitted successfully: {data.get('message')}")
                else:
                    self.log_result("Submit valid estate request", False, 
                                  "Success flag not set in response", data)
            else:
                self.log_result("Submit valid estate request", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Submit valid estate request", False, f"Exception: {str(e)}")

        # Test 2: Duplicate email prevention
        try:
            response = requests.post(f"{API_BASE}/estate-requests", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 409:
                data = response.json()
                self.log_result("Prevent duplicate email", True, 
                              f"Correctly rejected duplicate: {data.get('error')}")
            else:
                self.log_result("Prevent duplicate email", False, 
                              f"Expected 409, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Prevent duplicate email", False, f"Exception: {str(e)}")

        # Test 3: Missing fields validation
        test_cases = [
            ({"email": self.test_email, "phone": "+234-801-234-5678"}, "estate_name"),
            ({"estate_name": "Test Estate", "phone": "+234-801-234-5678"}, "email"),
            ({"estate_name": "Test Estate", "email": self.test_email}, "phone"),
        ]
        
        for payload, missing_field in test_cases:
            try:
                response = requests.post(f"{API_BASE}/estate-requests", 
                                       json=payload, 
                                       headers={"Content-Type": "application/json"})
                
                if response.status_code == 400:
                    data = response.json()
                    self.log_result(f"Validate missing {missing_field}", True, 
                                  f"Correctly rejected: {data.get('error')}")
                else:
                    self.log_result(f"Validate missing {missing_field}", False, 
                                  f"Expected 400, got {response.status_code}", response.text)
                    
            except Exception as e:
                self.log_result(f"Validate missing {missing_field}", False, f"Exception: {str(e)}")

        # Test 4: Invalid email format
        try:
            payload = {
                "estate_name": "Test Estate",
                "email": "invalid-email",
                "phone": "+234-801-234-5678"
            }
            
            response = requests.post(f"{API_BASE}/estate-requests", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 400:
                data = response.json()
                self.log_result("Validate invalid email format", True, 
                              f"Correctly rejected: {data.get('error')}")
            else:
                self.log_result("Validate invalid email format", False, 
                              f"Expected 400, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Validate invalid email format", False, f"Exception: {str(e)}")

    def test_superadmin_list_requests(self):
        """Test GET /api/superadmin/requests - List all estate requests"""
        print("=== Testing Superadmin List Requests ===")
        
        try:
            response = requests.get(f"{API_BASE}/superadmin/requests")
            
            if response.status_code == 200:
                data = response.json()
                if "requests" in data and isinstance(data["requests"], list):
                    # Check if our test request is in the list
                    found_test_request = False
                    for request in data["requests"]:
                        if request.get("email") == self.test_email:
                            found_test_request = True
                            self.test_request_id = request.get("id")
                            break
                    
                    # Verify response structure
                    if data["requests"]:
                        sample_request = data["requests"][0]
                        required_fields = ["id", "estate_name", "email", "phone", "status", "created_at"]
                        missing_fields = [field for field in required_fields if field not in sample_request]
                        
                        if not missing_fields:
                            self.log_result("List requests structure", True, 
                                          f"Found {len(data['requests'])} requests with correct structure")
                        else:
                            self.log_result("List requests structure", False, 
                                          f"Missing fields: {missing_fields}", sample_request)
                    else:
                        self.log_result("List requests structure", True, "Empty requests list returned")
                    
                    # Check cache headers
                    cache_control = response.headers.get("Cache-Control", "")
                    if "no-store" in cache_control or "no-cache" in cache_control:
                        self.log_result("No-cache headers", True, f"Cache-Control: {cache_control}")
                    else:
                        self.log_result("No-cache headers", False, f"Cache-Control: {cache_control}")
                        
                    if found_test_request:
                        self.log_result("Find test request in list", True, f"Request ID: {self.test_request_id}")
                    else:
                        self.log_result("Find test request in list", False, "Test request not found in list")
                        
                else:
                    self.log_result("List requests format", False, "Response missing 'requests' array", data)
            else:
                self.log_result("List requests", False, f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("List requests", False, f"Exception: {str(e)}")

    def test_superadmin_approve_request(self):
        """Test POST /api/superadmin/requests/approve - Approve and create account"""
        print("=== Testing Superadmin Approve Request ===")
        
        if not self.test_request_id:
            self.log_result("Approve request setup", False, "No test request ID available")
            return
            
        # Test 1: Valid approval
        try:
            payload = {
                "request_id": self.test_request_id,
                "password": "testpass123"
            }
            
            response = requests.post(f"{API_BASE}/superadmin/requests/approve", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_result("Approve valid request", True, 
                                  f"Account created: {data.get('message')}, User ID: {data.get('user_id')}")
                else:
                    self.log_result("Approve valid request", False, "Success flag not set", data)
            else:
                self.log_result("Approve valid request", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Approve valid request", False, f"Exception: {str(e)}")

        # Test 2: Prevent duplicate approval
        try:
            response = requests.post(f"{API_BASE}/superadmin/requests/approve", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 409:
                data = response.json()
                self.log_result("Prevent duplicate approval", True, 
                              f"Correctly rejected: {data.get('error')}")
            else:
                self.log_result("Prevent duplicate approval", False, 
                              f"Expected 409, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Prevent duplicate approval", False, f"Exception: {str(e)}")

        # Test 3: Missing request_id validation
        try:
            payload = {"password": "testpass123"}
            response = requests.post(f"{API_BASE}/superadmin/requests/approve", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 400:
                data = response.json()
                self.log_result("Validate missing request_id", True, 
                              f"Correctly rejected: {data.get('error')}")
            else:
                self.log_result("Validate missing request_id", False, 
                              f"Expected 400, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Validate missing request_id", False, f"Exception: {str(e)}")

        # Test 4: Short password validation
        try:
            payload = {
                "request_id": self.test_request_id,
                "password": "123"
            }
            response = requests.post(f"{API_BASE}/superadmin/requests/approve", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 400:
                data = response.json()
                self.log_result("Validate short password", True, 
                              f"Correctly rejected: {data.get('error')}")
            else:
                self.log_result("Validate short password", False, 
                              f"Expected 400, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Validate short password", False, f"Exception: {str(e)}")

        # Test 5: Non-existent request_id
        try:
            fake_id = str(uuid.uuid4())
            payload = {
                "request_id": fake_id,
                "password": "testpass123"
            }
            response = requests.post(f"{API_BASE}/superadmin/requests/approve", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 404:
                data = response.json()
                self.log_result("Handle non-existent request_id", True, 
                              f"Correctly rejected: {data.get('error')}")
            else:
                self.log_result("Handle non-existent request_id", False, 
                              f"Expected 404, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Handle non-existent request_id", False, f"Exception: {str(e)}")

    def test_superadmin_reject_request(self):
        """Test POST /api/superadmin/requests/reject - Reject a request"""
        print("=== Testing Superadmin Reject Request ===")
        
        # Create a new test request for rejection
        test_email_reject = f"reject_{uuid.uuid4().hex[:8]}@example.com"
        try:
            payload = {
                "estate_name": "Reject Test Estate",
                "email": test_email_reject,
                "phone": "+234-801-999-9999"
            }
            
            response = requests.post(f"{API_BASE}/estate-requests", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code != 200:
                self.log_result("Create request for rejection test", False, 
                              f"Failed to create test request: {response.status_code}")
                return
                
        except Exception as e:
            self.log_result("Create request for rejection test", False, f"Exception: {str(e)}")
            return

        # Get the request ID
        reject_request_id = None
        try:
            response = requests.get(f"{API_BASE}/superadmin/requests")
            if response.status_code == 200:
                data = response.json()
                for request in data["requests"]:
                    if request.get("email") == test_email_reject:
                        reject_request_id = request.get("id")
                        break
        except Exception as e:
            self.log_result("Get reject request ID", False, f"Exception: {str(e)}")
            return

        if not reject_request_id:
            self.log_result("Get reject request ID", False, "Could not find reject test request")
            return

        # Test 1: Valid rejection
        try:
            payload = {"request_id": reject_request_id}
            response = requests.post(f"{API_BASE}/superadmin/requests/reject", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 200:
                data = response.json()
                if data.get("success"):
                    self.log_result("Reject valid request", True, 
                                  f"Request rejected: {data.get('message')}")
                else:
                    self.log_result("Reject valid request", False, "Success flag not set", data)
            else:
                self.log_result("Reject valid request", False, 
                              f"HTTP {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Reject valid request", False, f"Exception: {str(e)}")

        # Test 2: Prevent rejecting non-pending request
        try:
            response = requests.post(f"{API_BASE}/superadmin/requests/reject", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 409:
                data = response.json()
                self.log_result("Prevent rejecting non-pending", True, 
                              f"Correctly rejected: {data.get('error')}")
            else:
                self.log_result("Prevent rejecting non-pending", False, 
                              f"Expected 409, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Prevent rejecting non-pending", False, f"Exception: {str(e)}")

        # Test 3: Missing request_id validation
        try:
            payload = {}
            response = requests.post(f"{API_BASE}/superadmin/requests/reject", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 400:
                data = response.json()
                self.log_result("Validate missing request_id (reject)", True, 
                              f"Correctly rejected: {data.get('error')}")
            else:
                self.log_result("Validate missing request_id (reject)", False, 
                              f"Expected 400, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Validate missing request_id (reject)", False, f"Exception: {str(e)}")

        # Test 4: Non-existent request_id
        try:
            fake_id = str(uuid.uuid4())
            payload = {"request_id": fake_id}
            response = requests.post(f"{API_BASE}/superadmin/requests/reject", 
                                   json=payload, 
                                   headers={"Content-Type": "application/json"})
            
            if response.status_code == 404:
                data = response.json()
                self.log_result("Handle non-existent request_id (reject)", True, 
                              f"Correctly rejected: {data.get('error')}")
            else:
                self.log_result("Handle non-existent request_id (reject)", False, 
                              f"Expected 404, got {response.status_code}", response.text)
                
        except Exception as e:
            self.log_result("Handle non-existent request_id (reject)", False, f"Exception: {str(e)}")

    def run_all_tests(self):
        """Run all API tests"""
        print("🚀 Starting Estate Requests API Testing")
        print(f"Base URL: {BASE_URL}")
        print(f"API Base: {API_BASE}")
        print(f"Test Email: {self.test_email}")
        print("=" * 60)
        
        # Run tests in sequence
        self.test_public_estate_request_submission()
        time.sleep(1)  # Brief pause between test suites
        
        self.test_superadmin_list_requests()
        time.sleep(1)
        
        self.test_superadmin_approve_request()
        time.sleep(1)
        
        self.test_superadmin_reject_request()
        
        # Summary
        print("=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        total_tests = len(self.test_results)
        passed_tests = sum(1 for result in self.test_results if result["success"])
        failed_tests = total_tests - passed_tests
        
        print(f"Total Tests: {total_tests}")
        print(f"Passed: {passed_tests} ✅")
        print(f"Failed: {failed_tests} ❌")
        print(f"Success Rate: {(passed_tests/total_tests)*100:.1f}%")
        
        if failed_tests > 0:
            print("\n❌ FAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"  - {result['test']}: {result['details']}")
        
        print("\n🎯 CRITICAL ISSUES:")
        critical_failures = []
        for result in self.test_results:
            if not result["success"] and any(keyword in result["test"].lower() 
                                           for keyword in ["valid", "approve", "reject", "list"]):
                critical_failures.append(result["test"])
        
        if critical_failures:
            for failure in critical_failures:
                print(f"  - {failure}")
        else:
            print("  None - All core functionality working ✅")

if __name__ == "__main__":
    tester = EstateRequestsAPITester()
    tester.run_all_tests()