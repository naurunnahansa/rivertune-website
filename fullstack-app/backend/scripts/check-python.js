#!/usr/bin/env node

const { spawn } = require('child_process');

console.log('Checking Python environment for code execution...\n');

// Check if Python3 is available
const checkPython = () => {
  return new Promise((resolve) => {
    const python = spawn('python3', ['--version']);
    
    let output = '';
    python.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    python.stderr.on('data', (data) => {
      output += data.toString();
    });
    
    python.on('close', (code) => {
      if (code === 0) {
        console.log('✅ Python3:', output.trim());
        resolve(true);
      } else {
        console.log('❌ Python3 not found');
        resolve(false);
      }
    });
    
    python.on('error', () => {
      console.log('❌ Python3 not installed');
      resolve(false);
    });
  });
};

// Check required packages
const checkPackage = (packageName) => {
  return new Promise((resolve) => {
    const check = spawn('python3', ['-c', `import ${packageName}; print("${packageName} available")`]);
    
    let output = '';
    check.stdout.on('data', (data) => {
      output += data.toString();
    });
    
    check.on('close', (code) => {
      if (code === 0) {
        console.log(`✅ ${packageName}: Available`);
        resolve(true);
      } else {
        console.log(`❌ ${packageName}: Not installed`);
        resolve(false);
      }
    });
    
    check.on('error', () => {
      console.log(`❌ ${packageName}: Error checking`);
      resolve(false);
    });
  });
};

// Run all checks
const runChecks = async () => {
  const pythonAvailable = await checkPython();
  
  if (!pythonAvailable) {
    console.log('\n❌ Python3 is required for code execution');
    console.log('Install Python3: https://python.org/downloads/');
    return;
  }
  
  console.log('\nChecking required packages...');
  const packages = ['numpy', 'matplotlib'];
  const results = await Promise.all(packages.map(checkPackage));
  
  const allAvailable = results.every(Boolean);
  
  if (allAvailable) {
    console.log('\n🎉 Python environment is ready for code execution!');
  } else {
    console.log('\n⚠️  Some packages are missing. Install with:');
    console.log('pip3 install -r requirements.txt');
  }
};

runChecks().catch(console.error);