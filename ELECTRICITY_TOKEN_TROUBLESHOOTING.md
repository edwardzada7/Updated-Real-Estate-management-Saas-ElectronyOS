# Electricity Token Generation - Troubleshooting Guide

## 🔴 ERROR: Token Insert Failed

### Error Message in Logs:
```
❌ TOKEN INSERT ERROR: {
  code: 'PGRST204',
  message: "Could not find the 'payment_reference' column of 'electricity_tokens' in the schema cache"
}
```

---

## ✅ SOLUTION: Run Database Migration

### Step 1: Open Supabase Dashboard
1. Go to your Supabase project
2. Click on **SQL Editor** in the left menu

### Step 2: Run the Quick Fix SQL

**Option A: Use the Quick Fix File**
1. Open `/app/ELECTRICITY_TABLE_FIX.sql`
2. Copy the entire contents
3. Paste into Supabase SQL Editor
4. Click **Run**

**Option B: Use the Main Migration File**
1. Open `/app/SUPABASE_MIGRATION.sql`
2. Copy the entire contents
3. Paste into Supabase SQL Editor
4. Click **Run**

### Step 3: Verify Table Creation

Run this query in Supabase SQL Editor:
```sql
SELECT 
  column_name, 
  data_type, 
  is_nullable
FROM information_schema.columns
WHERE table_name = 'electricity_tokens'
  AND table_schema = 'public'
ORDER BY ordinal_position;
```

**Expected output:**
```
column_name | data_type                    | is_nullable
------------|------------------------------|------------
id          | uuid                         | NO
user_id     | uuid                         | NO
estate_id   | uuid                         | NO
amount      | numeric                      | NO
units       | numeric                      | NO
token       | text                         | NO
created_at  | timestamp with time zone     | YES
```

---

## 🔍 Common Issues & Fixes

### Issue 1: Table Doesn't Exist

**Symptoms:**
- Error: "relation 'electricity_tokens' does not exist"
- Backend logs show PGRST204 error

**Fix:**
Run the SQL migration (see steps above)

---

### Issue 2: Column Mismatch

**Symptoms:**
- Error: "Could not find the 'payment_reference' column"
- Table exists but has different columns

**Fix:**
The current code doesn't use `payment_reference` anymore. Just run the quick fix SQL which creates the table without that column.

If you already have a table with different schema:

**Option 1: Drop and Recreate (⚠️ Deletes existing data)**
```sql
DROP TABLE IF EXISTS public.electricity_tokens CASCADE;
-- Then run the creation script from ELECTRICITY_TABLE_FIX.sql
```

**Option 2: Migrate Data (Safer)**
```sql
-- Create new table
CREATE TABLE IF NOT EXISTS public.electricity_tokens_new (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  estate_id UUID NOT NULL,
  amount NUMERIC(10,2) NOT NULL,
  units NUMERIC(10,2) NOT NULL,
  token TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Copy existing data (if any)
INSERT INTO public.electricity_tokens_new (user_id, estate_id, amount, units, token, created_at)
SELECT user_id, estate_id, amount, units, token, created_at 
FROM public.electricity_tokens;

-- Drop old table
DROP TABLE public.electricity_tokens CASCADE;

-- Rename new table
ALTER TABLE public.electricity_tokens_new RENAME TO electricity_tokens;

-- Add RLS and policies (run from ELECTRICITY_TABLE_FIX.sql)
```

---

### Issue 3: RLS Policy Blocks Insert

**Symptoms:**
- Error: "new row violates row-level security policy"
- Insert fails even though table exists

**Fix:**
Add the correct RLS policy:
```sql
ALTER TABLE public.electricity_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY IF NOT EXISTS "Allow insert for all authenticated"
  ON public.electricity_tokens FOR INSERT
  WITH CHECK (true);
```

---

### Issue 4: Foreign Key Constraint

**Symptoms:**
- Error: "violates foreign key constraint"
- user_id or estate_id doesn't exist

**Fix:**
Ensure the user_id and estate_id exist in their respective tables. The current schema doesn't enforce foreign keys, so this shouldn't happen unless you modified it.

---

## 🧪 Testing After Fix

### Test 1: Check Table Exists
```sql
SELECT COUNT(*) FROM public.electricity_tokens;
```

**Expected:** `0` (if new table) or number of existing tokens

---

### Test 2: Manual Insert Test
```sql
-- Replace with actual user_id and estate_id from your database
INSERT INTO public.electricity_tokens (user_id, estate_id, amount, units, token)
VALUES (
  'dbe26fb2-e33a-4255-beb4-267484b3ebe8',  -- Replace with real user_id
  '679848e6-3f55-4344-9caa-2637b17a2fc1',  -- Replace with real estate_id
  5000.00,
  50.00,
  '123456789012'
);
```

**Expected:** Success, no errors

---

### Test 3: Verify Insert
```sql
SELECT * FROM public.electricity_tokens ORDER BY created_at DESC LIMIT 1;
```

**Expected:** Shows the test record

---

### Test 4: Check RLS Policies
```sql
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'electricity_tokens';
```

**Expected:** At least 2 policies (SELECT and INSERT)

---

## 🔄 End-to-End Test

After running the migration:

1. **Login as resident**
2. **Go to Buy Electricity card**
3. **Enter amount:** 5000
4. **Click "Buy Power"**
5. **Complete payment** (use Paystack test card)
6. **Check backend logs:**
   ```
   🔌 Processing electricity payment...
   💡 Units calculated: 50 (Amount: 5000 / Tariff: 100)
   🔑 Generated token: 123456789012
   💾 Inserting electricity token: {...}
   ✅ Electricity token created in database: [...]
   ```

7. **Check database:**
   ```sql
   SELECT * FROM electricity_tokens ORDER BY created_at DESC LIMIT 1;
   ```

8. **Check dashboard:**
   - Token should appear in "Recent Tokens"
   - Notification should be sent

---

## 🐛 Still Having Issues?

### Check Backend Logs
Look for detailed error messages:
```
❌ TOKEN INSERT ERROR: {...}
Error details: {
  message: "...",
  details: "...",
  hint: "...",
  code: "..."
}
```

### Common Error Codes:
- **PGRST204**: Table/column doesn't exist → Run migration
- **23505**: Unique constraint violation → Token might already exist
- **23503**: Foreign key violation → user_id or estate_id invalid
- **42P01**: Relation doesn't exist → Table not created

### Enable Detailed Logging
The verify route now logs:
- Token data being inserted
- Full error details
- Inserted token confirmation

Check `/var/log/supervisor/nextjs.out.log` or browser network tab for details.

---

## 📋 Checklist

Before reporting further issues, verify:

- [ ] SQL migration run successfully in Supabase
- [ ] Table `electricity_tokens` exists
- [ ] Table has correct columns (id, user_id, estate_id, amount, units, token, created_at)
- [ ] RLS is enabled on table
- [ ] Insert policy exists (`Allow insert for all authenticated`)
- [ ] Test insert works manually
- [ ] Estate has `electricity_tariff` set
- [ ] Paystack keys configured correctly

---

## ✅ Quick Commands Reference

**Check if table exists:**
```sql
SELECT EXISTS (
  SELECT FROM information_schema.tables 
  WHERE table_schema = 'public' 
  AND table_name = 'electricity_tokens'
);
```

**Check table structure:**
```sql
\d electricity_tokens
```

**Count tokens:**
```sql
SELECT COUNT(*) FROM electricity_tokens;
```

**View recent tokens:**
```sql
SELECT * FROM electricity_tokens 
ORDER BY created_at DESC 
LIMIT 5;
```

**Check RLS status:**
```sql
SELECT 
  tablename,
  rowsecurity 
FROM pg_tables 
WHERE tablename = 'electricity_tokens';
```

---

## 🎯 Summary

**Most common issue:** Table doesn't exist or has wrong schema

**Solution:** Run `/app/ELECTRICITY_TABLE_FIX.sql` in Supabase SQL Editor

**After fix:** Electricity tokens will be generated and saved successfully

---

**If you've run the migration and still see errors, check the error code and refer to the troubleshooting sections above.**
