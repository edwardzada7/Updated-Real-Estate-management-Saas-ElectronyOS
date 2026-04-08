# Electricity Vending System - Complete Documentation

## ✅ Feature Implemented

The electricity vending system allows residents to purchase prepaid electricity tokens through Paystack payment integration.

---

## 🎯 Features

### 1. **Buy Electricity Card (Resident Dashboard)**
- Input amount in Nigerian Naira (₦)
- Real-time unit calculation based on estate tariff
- Visual feedback showing estimated units
- "Buy Power" button to initiate payment
- Displays recent electricity tokens (last 10)

### 2. **Real-Time Unit Calculation**
```javascript
units = amount / estate.electricity_tariff
```
- Updates automatically as user types amount
- Shows: "You will get: XX units"
- Displays current tariff rate

### 3. **Payment Integration**
- Uses existing Paystack payment flow
- Payment type: `electricity`
- Metadata includes: amount, user_id
- Redirects to Paystack checkout
- Returns to callback page after payment

### 4. **Token Generation (Backend)**
- Generates 12-digit random token
- Calculates units: `amount / tariff`
- Stores in `electricity_tokens` table
- Creates payment record
- Sends notification to user

### 5. **Token Display & History**
- Shows most recent 10 tokens
- Each token displays:
  - Token number (12 digits)
  - Units purchased
  - Amount paid
  - Purchase date/time
  - Copy button

### 6. **Validation**
- Amount must be greater than 0
- Estate must have electricity tariff configured
- User must be assigned to an estate
- Disabled state if requirements not met

---

## 📊 Database Schema

### `electricity_tokens` Table

```sql
CREATE TABLE public.electricity_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  estate_id UUID NOT NULL REFERENCES public.estates(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL,
  units NUMERIC NOT NULL,
  token TEXT NOT NULL,
  payment_reference TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

**Indexes:**
- `idx_electricity_tokens_user_id` - Fast user lookups
- `idx_electricity_tokens_estate_id` - Fast estate lookups  
- `idx_electricity_tokens_created_at` - Sorted by date

**RLS Policies:**
- Users can view their own tokens
- Service role can insert tokens (for payment processing)

---

## 🔄 Payment Flow

### Step 1: User Enters Amount
```
1. User types amount (e.g., 5000)
2. System calculates units: 5000 / tariff
3. Displays: "You will get: 50 units" (if tariff = ₦100/unit)
4. User clicks "Buy Power"
```

### Step 2: Payment Initialization
```javascript
POST /api/payments/initialize
{
  email: user.email,
  amount: 5000,
  type: 'electricity',
  metadata: {
    amount: 5000,
    user_id: 'xxx'
  }
}
```

Response:
```javascript
{
  authorization_url: 'https://checkout.paystack.com/...',
  reference: 'pay_abc123...'
}
```

### Step 3: Paystack Checkout
- User redirected to Paystack
- Completes payment
- Redirected back to callback URL

### Step 4: Payment Verification
```javascript
GET /api/payments/verify/{reference}

Backend logic:
1. Verify with Paystack
2. Check metadata.type === 'electricity'
3. Get estate tariff
4. Calculate units = amount / tariff
5. Generate token (12 digits)
6. Insert into electricity_tokens table
7. Create payment record
8. Send notification
```

### Step 5: Token Delivery
**Notification:**
```
Title: "Electricity Token Generated"
Message: "Token: 123456789012 - Units: 50.00 - Amount: ₦5,000"
Type: electricity
```

**Dashboard Display:**
- Token appears in "Recent Tokens" list
- User can copy token
- Shows all purchase details

---

## 💻 Code Implementation

### Frontend (`/app/app/resident/dashboard/page.js`)

**State:**
```javascript
const [electricityAmount, setElectricityAmount] = useState('')
const [estimatedUnits, setEstimatedUnits] = useState(0)
const [electricityTokens, setElectricityTokens] = useState([])
const [buyingElectricity, setBuyingElectricity] = useState(false)
```

**Unit Calculation:**
```javascript
const handleElectricityAmountChange = (value) => {
  setElectricityAmount(value)
  const amount = parseFloat(value)
  if (amount > 0 && estate?.electricity_tariff) {
    const units = amount / estate.electricity_tariff
    setEstimatedUnits(units)
  } else {
    setEstimatedUnits(0)
  }
}
```

**Purchase Function:**
```javascript
const handleBuyElectricity = async () => {
  const amount = parseFloat(electricityAmount)
  
  // Validation
  if (!amount || amount <= 0) return alert('Invalid amount')
  if (!estate?.electricity_tariff) return alert('Tariff not configured')
  
  // Initialize payment
  const response = await fetch('/api/payments/initialize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: user.email,
      amount: amount,
      type: 'electricity',
      metadata: { amount, user_id: user.id }
    })
  })
  
  // Redirect to Paystack
  window.location.href = data.authorization_url
}
```

**Fetch Tokens:**
```javascript
// In fetchData()
const { data: tokensData } = await supabase
  .from('electricity_tokens')
  .select('*')
  .eq('user_id', authUser.id)
  .order('created_at', { ascending: false })
  .limit(10)

setElectricityTokens(tokensData || [])
```

---

### Backend (`/app/app/api/payments/initialize/route.js`)

**Updated to accept type and metadata:**
```javascript
const { email, amount, callback_url, type, metadata } = await request.json()

const paystackMetadata = {
  user_id: user.id,
  type: type || 'charges', // 'charges' or 'electricity'
  ...metadata
}
```

---

### Backend (`/app/app/api/payments/verify/[reference]/route.js`)

**Electricity Payment Processing:**
```javascript
const paymentType = paystackResult.data.metadata?.type || 'charges'

if (paymentType === 'electricity') {
  // Get estate tariff
  const { data: estate } = await supabase
    .from('estates')
    .select('electricity_tariff')
    .eq('id', profile.estate_id)
    .single()

  // Calculate units
  const units = paidAmountNaira / estate.electricity_tariff

  // Generate token (12-digit)
  const token = Math.random().toString().slice(2, 14)

  // Insert electricity token
  await supabase.from('electricity_tokens').insert({
    id: uuidv4(),
    user_id: profile.id,
    estate_id: profile.estate_id,
    amount: paidAmountNaira,
    units: units,
    token: token,
    payment_reference: reference,
    created_at: new Date().toISOString()
  })

  // Create notification
  await supabase.from('notifications').insert({
    user_id: profile.id,
    title: 'Electricity Token Generated',
    message: `Token: ${token} | Units: ${units.toFixed(2)} | Amount: ${formattedAmount}`,
    type: 'electricity',
    link: '/resident/dashboard',
    metadata: { token, units, amount: paidAmountNaira },
    read: false
  })

  return NextResponse.json({
    status: 'success',
    token: token,
    units: units
  })
}
```

---

## 🧪 Testing Guide

### Prerequisites:
1. **Run SQL Migration:** Execute `/app/SUPABASE_MIGRATION.sql` in Supabase
2. **Configure Tariff:** Admin must set `electricity_tariff` in estates table
3. **Paystack Keys:** Ensure `PAYSTACK_SECRET_KEY` is in `.env`

---

### Test Case 1: View Electricity Card

1. **Login as Resident**
2. **Go to Dashboard**
3. **Find "Buy Electricity" card**

**Expected:**
- ✅ Card displays with Zap icon
- ✅ Amount input field
- ✅ "Buy Power" button
- ✅ Shows tariff if configured
- ✅ Or shows "Tariff not configured" message

---

### Test Case 2: Unit Calculation

1. **Enter amount:** 5000
2. **Check estimation display**

**Expected:**
```
You will get: XX units
Tariff: ₦YY/unit
```

**Example:**
- Amount: ₦5,000
- Tariff: ₦100/unit
- Result: "You will get: 50.00 units"

---

### Test Case 3: Purchase Electricity

1. **Enter amount:** 2000
2. **Click "Buy Power"**
3. **Complete Paystack payment** (use test card)
4. **Return to dashboard**

**Expected:**
- ✅ Redirected to Paystack
- ✅ Payment successful
- ✅ Redirected back to app
- ✅ Notification created
- ✅ Token appears in "Recent Tokens"
- ✅ Token is 12 digits
- ✅ Units calculated correctly
- ✅ Amount matches payment

---

### Test Case 4: Token History

1. **Make 2-3 electricity purchases**
2. **Check "Recent Tokens" section**

**Expected:**
- ✅ Shows last 10 tokens
- ✅ Newest first (sorted by date)
- ✅ Each token shows:
  - Token number (12 digits)
  - Units
  - Amount
  - Date/time
  - Copy button

---

### Test Case 5: Copy Token

1. **Click copy button** on any token
2. **Paste somewhere** (e.g., Notepad)

**Expected:**
- ✅ Alert: "Token copied to clipboard!"
- ✅ Token pasted correctly
- ✅ Token is 12 digits

---

### Test Case 6: No Tariff Configured

**Setup:**
- Estate has no `electricity_tariff` set

**Expected:**
- ✅ Shows: "Electricity tariff not configured. Please contact admin."
- ✅ Input and button disabled or hidden

---

### Test Case 7: Validation

**Test invalid inputs:**
- Amount = 0
- Amount = negative number
- Amount = empty

**Expected:**
- ✅ Button disabled when amount ≤ 0
- ✅ Alert: "Please enter a valid amount"
- ✅ No Paystack redirect

---

### Test Case 8: Existing Payment Flow Not Broken

1. **Make charges payment** (Pay Now button)
2. **Complete payment**

**Expected:**
- ✅ Charges payment still works
- ✅ Charges marked as paid
- ✅ Payment notification sent
- ✅ Electricity flow not affected

---

## 🐛 Troubleshooting

### Issue: "Tariff not configured"

**Check:**
```sql
SELECT electricity_tariff FROM estates WHERE id = 'your-estate-id';
```

**Fix:**
```sql
UPDATE estates 
SET electricity_tariff = 100 
WHERE id = 'your-estate-id';
```

---

### Issue: Token not generated after payment

**Check console logs:**
```
🔌 Processing electricity payment...
Units calculated: XX (Amount: YY / Tariff: ZZ)
Generated token: 123456789012
✅ Electricity token created
```

**Debug:**
1. Check payment verification endpoint logs
2. Verify `electricity_tokens` table exists
3. Check RLS policies allow service role to insert

---

### Issue: Units calculation wrong

**Formula:**
```javascript
units = amount / estate.electricity_tariff
```

**Example:**
- Amount: ₦5,000
- Tariff: ₦100/unit
- Units: 5000 / 100 = 50

**Check:**
- Tariff value in database
- Amount passed to backend
- Calculation in verification endpoint

---

## 📋 Admin Setup Checklist

Before residents can purchase electricity:

- [ ] Run SQL migration (`SUPABASE_MIGRATION.sql`)
- [ ] Verify `electricity_tokens` table created
- [ ] Set electricity tariff for estate:
  ```sql
  UPDATE estates 
  SET electricity_tariff = 100 
  WHERE id = 'estate-id';
  ```
- [ ] Verify Paystack integration working
- [ ] Test purchase flow end-to-end
- [ ] Check notifications are created
- [ ] Verify tokens display correctly

---

## 🎯 Feature Summary

**What Residents Can Do:**
1. Enter amount they want to pay
2. See estimated units before payment
3. Pay via Paystack
4. Instantly receive 12-digit electricity token
5. View purchase history (last 10 tokens)
6. Copy tokens easily

**What Happens Behind the Scenes:**
1. Payment processed securely via Paystack
2. Token generated randomly (12 digits)
3. Units calculated: amount / tariff
4. Saved to database with full details
5. Notification sent to user
6. Token ready to use immediately

**What's Protected:**
- ✅ Existing charges payment flow unchanged
- ✅ Notifications system working
- ✅ Payment verification secure
- ✅ Database transactions safe
- ✅ User can only see their own tokens

---

## 🚀 Next Steps

1. **Run SQL migration** if not done already
2. **Set electricity tariff** for your estate(s)
3. **Test the flow** with Paystack test card
4. **Verify tokens are generated**
5. **Check notifications are sent**

**Electricity vending system is ready to use! ⚡**
