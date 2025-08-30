# Python Code Execution Backend

This document explains the sandboxed Python code execution system implemented for the Melynoise learning platform.

## Overview

The backend now supports secure, sandboxed Python code execution for educational purposes. Students can write and execute Python code directly in the Monaco Editor, and the results are displayed in real-time.

## Security Features

### Code Validation
- **Dangerous operations blocked**: `os`, `subprocess`, `sys`, `exec`, `eval`, `open`, `file`, `input`, `exit`, `quit`
- **Import restrictions**: Only whitelisted packages are allowed
- **Code length limits**: Maximum 10,000 characters per execution
- **Output limits**: Maximum 10,000 characters output to prevent spam

### Execution Environment
- **Timeout protection**: 15-second execution limit (configurable)
- **Process isolation**: Each execution runs in a separate Python process
- **Temporary files**: Code is written to temporary files that are auto-cleaned
- **Restricted environment variables**: Limited PATH and environment access

### Allowed Libraries
- **Core Python**: `math`, `statistics`, `random`, `datetime`, `json`, `collections`, `itertools`, `functools`
- **Scientific computing**: `numpy`, `matplotlib.pyplot` (with safe backend)
- **Data structures**: `typing`, `dataclasses`, `enum`, `copy`

## API Endpoints

### POST `/api/v1/code/execute`
Execute Python code in a sandboxed environment.

**Headers:**
- `Authorization: Bearer <supabase_jwt_token>` (required)
- `Content-Type: application/json`

**Request Body:**
```json
{
  "code": "print('Hello, World!')",
  "timeout": 15000
}
```

**Response:**
```json
{
  "success": true,
  "output": "Hello, World!",
  "executionTime": 145
}
```

**Error Response:**
```json
{
  "success": false,
  "error": "Dangerous operation detected...",
  "executionTime": 50
}
```

### GET `/api/v1/code/health`
Check if Python environment is properly configured.

**Response:**
```json
{
  "success": true,
  "python": "Python 3.9.6",
  "message": "Python execution environment is ready"
}
```

## Setup Instructions

### 1. Install Python Dependencies
```bash
cd backend
pip3 install -r requirements.txt
```

### 2. Verify Setup
```bash
npm run check-python
```

### 3. Start Development Server
```bash
# From root directory
npm run dev
```

## Frontend Integration

The CourseLearn component now calls the real Python execution API:

```typescript
const runCode = async () => {
  const response = await fetch('/api/v1/code/execute', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({
      code: code,
      timeout: 15000,
    }),
  });
  
  const result = await response.json();
  // Handle result...
};
```

## Example Course Code

The system works with educational Python code like:

```python
import numpy as np
import matplotlib.pyplot as plt

class Vector:
    def __init__(self, components):
        self.data = np.array(components)
    
    def magnitude(self):
        return np.sqrt(np.sum(self.data ** 2))
    
    def __add__(self, other):
        return Vector(self.data + other.data)

# Test the implementation
v1 = Vector([3, 4])
v2 = Vector([1, 2])

print(f"v1 magnitude: {v1.magnitude()}")
print(f"v1 + v2: {v1 + v2}")

# Create a simple plot
plt.figure(figsize=(8, 6))
x = np.linspace(0, 10, 100)
y = np.sin(x)
plt.plot(x, y)
plt.title("Sine Wave")
plt.show()
```

## File Structure

```
backend/
├── src/
│   ├── routes/
│   │   └── code.ts              # Main execution API
│   └── utils/
│       └── pythonSandbox.ts     # Security utilities
├── scripts/
│   └── check-python.js          # Environment checker
├── requirements.txt             # Python dependencies
└── temp/                        # Temporary execution files
```

## Security Considerations

1. **No file system access**: Students cannot read/write files
2. **No network access**: Code cannot make HTTP requests or connect to external services
3. **No system commands**: Process execution is blocked
4. **Memory limits**: Implemented through process timeout
5. **Input blocking**: No interactive input allowed

## Troubleshooting

### Python Not Found
```bash
# Install Python 3.9+
brew install python3  # macOS
sudo apt install python3  # Ubuntu

# Verify installation
python3 --version
```

### Missing Packages
```bash
# Install required packages
cd backend
pip3 install -r requirements.txt

# Check installation
npm run check-python
```

### Port Conflicts
```bash
# Kill processes on ports 3000 and 5173
lsof -ti:3000 | xargs kill -9
lsof -ti:5173 | xargs kill -9
```

## Future Enhancements

- [ ] Docker containerization for better isolation
- [ ] Memory usage monitoring
- [ ] Code complexity analysis
- [ ] Jupyter notebook support
- [ ] Real-time collaboration
- [ ] Performance metrics dashboard