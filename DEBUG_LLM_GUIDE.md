# 🔧 LLM Categorization Debug Guide

## Issues Fixed

### ✅ **Improved System Prompts**
- Clear JSON array format specification
- Explicit category whitelist enforcement
- Better examples in the prompt

### ✅ **Enhanced JSON Validation**
- Better markdown removal
- Robust error handling
- Detailed logging for debugging

### ✅ **Smart Category Mapping**
- Maps common variations to whitelist categories
- Handles case-insensitive matching
- Ensures meaningful rationale text

### ✅ **Better Error Handling**
- Comprehensive logging
- Graceful fallbacks
- Retry with stricter instructions

## 🧪 **Testing Your Setup**

### **1. Create your .env file:**
```bash
# In backend/.env
OPENAI_API_KEY=028fa2e1-fb69
OPENAI_BASE_URL=https://openai.proxy.com/v1
DEBUG=True
LOG_LEVEL=INFO
```

### **2. Test the LLM connection:**
```bash
cd backend
python test_llm.py
```

This will:
- Check if your API keys are working
- Test categorization with sample transactions
- Show detailed results and any errors

### **3. Check the logs:**
When you run the backend server, you'll see detailed logs:
```bash
cd backend
uvicorn app.main:app --reload
```

Look for:
- `LLM categorization attempt 1/3`
- `Raw LLM response: ...`
- `Cleaned LLM response: ...`

## 🔍 **Debugging Steps**

### **If categories are not assigned properly:**

1. **Check the logs** for LLM responses
2. **Verify API connection** with the test script
3. **Check category mapping** - the system now maps common variations

### **If rationale is empty:**

1. **Check the guardrails** - they now ensure meaningful rationale
2. **Look at the logs** to see what the LLM returned
3. **Verify JSON parsing** is working correctly

### **If you get "No providers available":**

1. **Check your .env file** exists and has correct API key
2. **Verify the API key format** (should start with your domain key)
3. **Test the connection** with the test script

## 📊 **Expected Results**

### **Good Response Example:**
```json
[
  {
    "category": "Food & Dining",
    "rationale": "Transaction description indicates a coffee shop purchase",
    "confidence": 0.9
  },
  {
    "category": "Transportation", 
    "rationale": "Description mentions gas station or fuel purchase",
    "confidence": 0.8
  }
]
```

### **Category Mapping Examples:**
- `"food"` → `"Food & Dining"`
- `"gas"` → `"Transportation"`
- `"shopping"` → `"Shopping"`
- `"bills"` → `"Utilities"`

## 🚀 **Quick Test Commands**

### **Test API Connection:**
```bash
cd backend
python test_llm.py
```

### **Check Available Providers:**
```bash
curl http://localhost:8000/providers
```

### **Test Full Categorization:**
1. Go to `http://localhost:3000/upload`
2. Upload a CSV file
3. Enable LLM categorization
4. Click "Analyze with AI"

## 🔧 **Common Issues & Solutions**

### **Issue: "Invalid JSON response"**
- **Cause**: LLM returned malformed JSON
- **Solution**: Check logs for raw response, improved parsing handles most cases

### **Issue: "No rationale provided"**
- **Cause**: LLM didn't provide rationale
- **Solution**: Guardrails now generate meaningful rationale automatically

### **Issue: Wrong categories**
- **Cause**: LLM used non-whitelist categories
- **Solution**: Enhanced mapping and validation ensures whitelist compliance

### **Issue: Empty results**
- **Cause**: API connection failed
- **Solution**: Check .env file and test with test_llm.py

## 📈 **Performance Tips**

1. **Use GPT-3.5-turbo** for faster responses
2. **Batch unknown transactions** for efficiency
3. **Check logs** to monitor API usage
4. **Test with small datasets** first

The system is now much more robust and should handle your proxy setup correctly!
