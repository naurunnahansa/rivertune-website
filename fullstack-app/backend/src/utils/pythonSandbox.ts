// Python sandbox configuration and utilities

export const ALLOWED_IMPORTS = [
  'numpy',
  'matplotlib.pyplot',
  'math',
  'random',
  'datetime',
  'json',
  'statistics',
  'collections',
  'itertools',
  'functools',
  'operator',
  'typing',
  'dataclasses',
  'enum',
  'copy',
];

export const SAFE_PYTHON_TEMPLATE = `
# Safe execution environment
import sys
import numpy as np
import matplotlib
matplotlib.use('Agg')  # Use non-interactive backend
import matplotlib.pyplot as plt
import math
import random
import statistics
from collections import defaultdict, Counter
from typing import List, Dict, Tuple, Optional

# Disable matplotlib GUI and set safe defaults
plt.ioff()  # Turn off interactive mode

# User code starts here
{USER_CODE}

# Auto-save plots if any were created
if plt.get_fignums():
    print("\\n[Plot generated - displaying figure data]")
    for fig_num in plt.get_fignums():
        fig = plt.figure(fig_num)
        print(f"Figure {fig_num}: {len(fig.axes)} subplot(s)")
        for i, ax in enumerate(fig.axes):
            print(f"  Subplot {i+1}: {ax.get_title() or 'Untitled'}")
`;

export const validateImports = (code: string): { valid: boolean; errors: string[] } => {
  const errors: string[] = [];
  const importRegex = /(?:^|\n)\s*(?:import|from)\s+([a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)*)/g;
  
  let match;
  while ((match = importRegex.exec(code)) !== null) {
    const importName = match[1];
    const baseModule = importName.split('.')[0];
    
    if (!ALLOWED_IMPORTS.some(allowed => 
      allowed === baseModule || 
      allowed.startsWith(baseModule + '.') ||
      baseModule.startsWith(allowed.split('.')[0])
    )) {
      errors.push(`Import '${importName}' is not allowed. Allowed imports: ${ALLOWED_IMPORTS.join(', ')}`);
    }
  }
  
  return { valid: errors.length === 0, errors };
};

export const createSafeCode = (userCode: string): string => {
  return SAFE_PYTHON_TEMPLATE.replace('{USER_CODE}', userCode);
};