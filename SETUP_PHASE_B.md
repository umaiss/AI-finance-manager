# 🚀 Phase B Setup Guide

## Quick Start

### 1. **Backend Setup**
```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Set up environment variables
cp .env.example .env
# Edit .env and add your API keys:
# OPENAI_API_KEY=your_key_here
# ANTHROPIC_API_KEY=your_key_here

# Start the server
uvicorn app.main:app --reload
```

### 2. **Frontend Setup**
```bash
# Install dependencies (if not already done)
npm install

# Start development server
npm run dev
```

### 3. **Test the Application**
1. Go to `http://localhost:3000`
2. Navigate to Upload page
3. Configure LLM settings (if API keys are available)
4. Upload a sample CSV or use the provided sample
5. Click "Analyze with AI" to see Phase B in action!

## 🔑 API Keys Required

### **OpenAI** (Recommended)
- Get your API key from: https://platform.openai.com/api-keys
- Add to `.env`: `OPENAI_API_KEY=sk-...`

### **Anthropic** (Alternative)
- Get your API key from: https://console.anthropic.com/
- Add to `.env`: `ANTHROPIC_API_KEY=sk-ant-...`

## 🎯 What's New in Phase B

### **Enhanced Categorization**
- ✅ AI-powered categorization for unknown transactions
- ✅ Provider selection (OpenAI/Anthropic)
- ✅ Model selection (GPT-3.5, GPT-4, Claude Haiku, Claude Sonnet)
- ✅ Rationale display for transparency

### **Improved UI/UX**
- ✅ LLM configuration panel
- ✅ Real-time provider availability checking
- ✅ Statistics dashboard showing AI vs rule-based results
- ✅ Enhanced data table with rationale column

### **Robust Error Handling**
- ✅ JSON validation and guardrails
- ✅ Automatic fallback to rule-based categorization
- ✅ Retry logic for failed API calls
- ✅ User-friendly error messages

## 📊 Expected Results

### **Without API Keys**
- Application works with rule-based categorization only
- Unknown transactions mapped to "Miscellaneous"
- All functionality available except AI enhancement

### **With API Keys**
- Enhanced categorization accuracy (~90-95% for unknowns)
- AI rationale displayed for each categorization
- Statistics showing before/after LLM processing
- Provider and model selection available

## 🔧 Troubleshooting

### **No Providers Available**
- Check API keys are correctly set in `.env`
- Verify API keys are valid and have credits
- Check network connectivity

### **Categorization Failures**
- Application automatically falls back to rule-based
- Check API rate limits and quotas
- Review error messages in browser console

### **Performance Issues**
- LLM processing may take 2-5 seconds for unknown transactions
- Consider using faster models (GPT-3.5 vs GPT-4)
- Batch processing is optimized for efficiency

## 🎉 Success Indicators

You'll know Phase B is working when you see:
- ✅ Provider selection panel with available options
- ✅ "Analyze with AI" button (instead of "Analyze Data")
- ✅ Statistics showing rule-based vs AI categorization
- ✅ Rationale column in the data table
- ✅ Enhanced accuracy for previously unknown transactions

Happy analyzing! 🚀
