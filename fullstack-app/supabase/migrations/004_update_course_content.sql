-- Update course content with more detailed markdown for learning

-- Update Linear Algebra Chapter 1: Vectors and Operations
UPDATE chapters 
SET chapter_content_markdown = E'# Vectors and Operations

## Introduction

Vectors are the fundamental building blocks of linear algebra. They represent quantities that have both magnitude and direction, like velocity or force. In programming, we can think of vectors as ordered lists of numbers.

## What You''ll Learn

In this chapter, you''ll implement a `Vector` class from scratch that supports:
- Vector creation and initialization
- Addition and subtraction
- Scalar multiplication
- Dot product calculation
- Magnitude (length) computation

## Mathematical Background

A vector in n-dimensional space is represented as:
$$\\vec{v} = [v_1, v_2, ..., v_n]$$

The magnitude of a vector is:
$$||\\vec{v}|| = \\sqrt{v_1^2 + v_2^2 + ... + v_n^2}$$

The dot product of two vectors:
$$\\vec{a} \\cdot \\vec{b} = a_1b_1 + a_2b_2 + ... + a_nb_n$$

## Your Task

Create a `Vector` class that implements these operations. Start with the template below:

```python
import numpy as np

class Vector:
    def __init__(self, components):
        """Initialize a vector with components"""
        # Store components as a numpy array
        self.data = np.array(components)
    
    def __str__(self):
        """String representation of the vector"""
        return f"Vector({self.data.tolist()})"
    
    def __add__(self, other):
        """Add two vectors"""
        # TODO: Implement vector addition
        pass
    
    def __sub__(self, other):
        """Subtract two vectors"""
        # TODO: Implement vector subtraction
        pass
    
    def scale(self, scalar):
        """Multiply vector by a scalar"""
        # TODO: Implement scalar multiplication
        pass
    
    def dot(self, other):
        """Calculate dot product with another vector"""
        # TODO: Implement dot product
        pass
    
    def magnitude(self):
        """Calculate the magnitude (length) of the vector"""
        # TODO: Implement magnitude calculation
        pass
    
    def normalize(self):
        """Return a unit vector in the same direction"""
        # TODO: Implement normalization
        pass

# Test your implementation
v1 = Vector([3, 4])
v2 = Vector([1, 2])

print(f"v1: {v1}")
print(f"v2: {v2}")
print(f"v1 + v2: {v1 + v2}")
print(f"v1 - v2: {v1 - v2}")
print(f"v1 magnitude: {v1.magnitude()}")
print(f"v1 · v2: {v1.dot(v2)}")
```

## Hints

1. **Vector Addition**: Add corresponding components
2. **Magnitude**: Use the Pythagorean theorem extended to n dimensions
3. **Dot Product**: Sum of component-wise multiplication
4. **Normalization**: Divide each component by the magnitude

## Success Criteria

Your implementation is complete when:
- ✅ Vectors can be added and subtracted
- ✅ Scalar multiplication works correctly
- ✅ Dot product returns the correct value
- ✅ Magnitude calculation is accurate
- ✅ Normalization produces unit vectors

Good luck! Remember, the AI tutor is here to help if you get stuck.'
WHERE course_id = '550e8400-e29b-41d4-a716-446655440001'
AND chapter_number = 1;

-- Update Linear Algebra Chapter 2: Matrices and Transformations
UPDATE chapters 
SET chapter_content_markdown = E'# Matrices and Transformations

## Introduction

Matrices are 2D arrays that represent linear transformations. When you multiply a matrix by a vector, you transform that vector into a new space. This is fundamental to computer graphics, machine learning, and data science.

## What You''ll Learn

In this chapter, you''ll implement a `Matrix` class that can:
- Store and manipulate 2D arrays
- Multiply matrices with vectors
- Multiply matrices with other matrices
- Calculate determinants
- Find inverse matrices
- Apply transformations (rotation, scaling, shearing)

## Mathematical Background

A matrix is a rectangular array of numbers:
$$A = \\begin{bmatrix} a_{11} & a_{12} & ... & a_{1n} \\\\ a_{21} & a_{22} & ... & a_{2n} \\\\ ... & ... & ... & ... \\\\ a_{m1} & a_{m2} & ... & a_{mn} \\end{bmatrix}$$

Matrix-vector multiplication transforms a vector:
$$\\vec{y} = A\\vec{x}$$

## Your Task

Implement a `Matrix` class with essential operations:

```python
import numpy as np

class Matrix:
    def __init__(self, data):
        """Initialize matrix from 2D list or numpy array"""
        self.data = np.array(data)
        self.rows, self.cols = self.data.shape
    
    def __str__(self):
        """String representation of the matrix"""
        return f"Matrix:\\n{self.data}"
    
    def __mul__(self, other):
        """Matrix multiplication (with matrix or vector)"""
        # TODO: Handle both matrix-matrix and matrix-vector multiplication
        pass
    
    def transpose(self):
        """Return the transpose of the matrix"""
        # TODO: Swap rows and columns
        pass
    
    def determinant(self):
        """Calculate the determinant (for square matrices)"""
        # TODO: Implement determinant calculation
        pass
    
    def inverse(self):
        """Calculate the inverse matrix (if it exists)"""
        # TODO: Implement matrix inversion
        pass
    
    @staticmethod
    def identity(size):
        """Create an identity matrix of given size"""
        # TODO: Create matrix with 1s on diagonal, 0s elsewhere
        pass
    
    @staticmethod
    def rotation_2d(angle):
        """Create a 2D rotation matrix for given angle (in radians)"""
        # TODO: Return rotation matrix
        pass
    
    @staticmethod
    def scaling_2d(sx, sy):
        """Create a 2D scaling matrix"""
        # TODO: Return scaling matrix
        pass

# Test your implementation
A = Matrix([[1, 2], [3, 4]])
v = Vector([5, 6])

print(f"Matrix A:\\n{A}")
print(f"A transpose:\\n{A.transpose()}")
print(f"A determinant: {A.determinant()}")
print(f"A * v: {A * v}")

# Test transformations
rotation = Matrix.rotation_2d(np.pi/4)  # 45 degrees
point = Vector([1, 0])
rotated = rotation * point
print(f"Rotated point: {rotated}")
```

## Hints

1. **Matrix Multiplication**: Row of first matrix × column of second matrix
2. **Transpose**: `A[i][j]` becomes `A[j][i]`
3. **Rotation Matrix**: Use cos and sin for rotation
4. **Identity Matrix**: Use `np.eye()` or create manually

## Visualization Challenge

After implementing the basics, create a function that visualizes transformations:

```python
import matplotlib.pyplot as plt

def visualize_transformation(matrix, vectors):
    """Visualize how a matrix transforms a set of vectors"""
    # TODO: Plot original and transformed vectors
    pass
```

## Success Criteria

Your implementation is complete when:
- ✅ Matrix-vector multiplication works correctly
- ✅ Matrix-matrix multiplication follows rules
- ✅ Transpose operation is correct
- ✅ Rotation matrices rotate vectors properly
- ✅ Scaling matrices scale vectors correctly

Keep coding! The AI tutor can provide hints on specific operations.'
WHERE course_id = '550e8400-e29b-41d4-a716-446655440001'
AND chapter_number = 2;

-- Update Calculus Chapter 1: Numerical Derivatives
UPDATE chapters 
SET chapter_content_markdown = E'# Numerical Derivatives

## Introduction

Derivatives measure the rate of change of functions. While calculus gives us analytical methods, numerical methods let us approximate derivatives for any function using code. This is essential for optimization, physics simulations, and machine learning.

## What You''ll Learn

In this chapter, you''ll implement:
- Forward difference method
- Backward difference method
- Central difference method
- Higher-order derivatives
- Gradient computation for multivariable functions

## Mathematical Background

The derivative of a function f at point x is:
$$f''(x) = \\lim_{h \\to 0} \\frac{f(x+h) - f(x)}{h}$$

Numerical approximations:
- **Forward Difference**: $f''(x) \\approx \\frac{f(x+h) - f(x)}{h}$
- **Backward Difference**: $f''(x) \\approx \\frac{f(x) - f(x-h)}{h}$
- **Central Difference**: $f''(x) \\approx \\frac{f(x+h) - f(x-h)}{2h}$

## Your Task

Create a numerical differentiation toolkit:

```python
import numpy as np
import matplotlib.pyplot as plt

def forward_difference(f, x, h=1e-5):
    """Calculate derivative using forward difference"""
    # TODO: Implement forward difference
    pass

def backward_difference(f, x, h=1e-5):
    """Calculate derivative using backward difference"""
    # TODO: Implement backward difference
    pass

def central_difference(f, x, h=1e-5):
    """Calculate derivative using central difference"""
    # TODO: Implement central difference
    pass

def second_derivative(f, x, h=1e-5):
    """Calculate second derivative numerically"""
    # TODO: Implement second derivative
    pass

def gradient(f, point, h=1e-5):
    """Calculate gradient of multivariable function"""
    # TODO: Calculate partial derivatives
    pass

def plot_derivative(f, f_prime, x_range):
    """Plot function and its derivative"""
    x = np.linspace(x_range[0], x_range[1], 1000)
    y = [f(xi) for xi in x]
    y_prime = [f_prime(xi) for xi in x]
    
    plt.figure(figsize=(10, 6))
    plt.subplot(2, 1, 1)
    plt.plot(x, y, ''b-'', label=''f(x)'')
    plt.legend()
    plt.grid(True)
    
    plt.subplot(2, 1, 2)
    plt.plot(x, y_prime, ''r-'', label="f''(x)")
    plt.legend()
    plt.grid(True)
    plt.show()

# Test functions
def test_func(x):
    return x**3 - 2*x**2 + x - 1

def actual_derivative(x):
    return 3*x**2 - 4*x + 1

# Test your implementation
x_test = 2.0
print(f"Function value at x={x_test}: {test_func(x_test)}")
print(f"Actual derivative: {actual_derivative(x_test)}")
print(f"Forward difference: {forward_difference(test_func, x_test)}")
print(f"Central difference: {central_difference(test_func, x_test)}")

# Visualize
plot_derivative(test_func, lambda x: central_difference(test_func, x), [-2, 4])

# Test gradient for 2D function
def f_2d(point):
    x, y = point
    return x**2 + y**2

grad = gradient(f_2d, [1, 1])
print(f"Gradient at (1,1): {grad}")
```

## Accuracy Analysis

Compare the accuracy of different methods:

```python
def compare_methods(f, f_prime_actual, x, h_values):
    """Compare accuracy of different numerical methods"""
    # TODO: Calculate errors for each method and h value
    # Plot error vs h on log-log scale
    pass
```

## Hints

1. **Step Size**: Smaller h gives better accuracy but can cause numerical errors
2. **Central Difference**: More accurate than forward/backward
3. **Gradient**: Apply partial derivatives to each variable
4. **Second Derivative**: Apply difference method twice

## Success Criteria

Your implementation is complete when:
- ✅ All three difference methods work correctly
- ✅ Second derivatives are calculated accurately
- ✅ Gradient works for multivariable functions
- ✅ Visualization shows function and derivative
- ✅ Error analysis demonstrates accuracy differences

Keep experimenting! Try different functions and step sizes.'
WHERE course_id = '550e8400-e29b-41d4-a716-446655440002'
AND chapter_number = 1;

-- Update Statistics Chapter 1: Probability Distributions
UPDATE chapters 
SET chapter_content_markdown = E'# Probability Distributions

## Introduction

Probability distributions describe how likely different outcomes are in random processes. They''re fundamental to statistics, machine learning, and data analysis. By implementing them yourself, you''ll gain deep understanding of how randomness works in code.

## What You''ll Learn

In this chapter, you''ll implement:
- Discrete distributions (Binomial, Poisson)
- Continuous distributions (Normal, Exponential)
- Sampling and random number generation
- Probability mass/density functions
- Cumulative distribution functions
- Statistical moments (mean, variance)

## Mathematical Background

For discrete distributions:
- **PMF (Probability Mass Function)**: $P(X = x)$
- **CDF (Cumulative Distribution Function)**: $P(X \\leq x)$

For continuous distributions:
- **PDF (Probability Density Function)**: $f(x)$
- **CDF**: $F(x) = \\int_{-\\infty}^{x} f(t) dt$

## Your Task

Build a probability distribution library:

```python
import numpy as np
import matplotlib.pyplot as plt
from scipy import stats

class Distribution:
    """Base class for probability distributions"""
    
    def sample(self, n=1):
        """Generate n random samples"""
        raise NotImplementedError
    
    def mean(self):
        """Calculate expected value"""
        raise NotImplementedError
    
    def variance(self):
        """Calculate variance"""
        raise NotImplementedError
    
    def plot(self, x_range=None):
        """Visualize the distribution"""
        raise NotImplementedError

class Binomial(Distribution):
    def __init__(self, n, p):
        """Binomial distribution with n trials, probability p"""
        self.n = n
        self.p = p
    
    def pmf(self, k):
        """Probability mass function"""
        # TODO: Implement binomial PMF
        # P(X = k) = C(n,k) * p^k * (1-p)^(n-k)
        pass
    
    def sample(self, size=1):
        """Generate random samples"""
        # TODO: Generate binomial random samples
        pass
    
    def mean(self):
        # TODO: Return n * p
        pass
    
    def variance(self):
        # TODO: Return n * p * (1 - p)
        pass

class Normal(Distribution):
    def __init__(self, mu, sigma):
        """Normal distribution with mean mu, std dev sigma"""
        self.mu = mu
        self.sigma = sigma
    
    def pdf(self, x):
        """Probability density function"""
        # TODO: Implement normal PDF
        # f(x) = (1/√(2πσ²)) * exp(-(x-μ)²/(2σ²))
        pass
    
    def cdf(self, x):
        """Cumulative distribution function"""
        # TODO: Implement normal CDF
        pass
    
    def sample(self, size=1):
        """Generate random samples using Box-Muller transform"""
        # TODO: Implement Box-Muller or use numpy
        pass
    
    def mean(self):
        return self.mu
    
    def variance(self):
        return self.sigma ** 2
    
    def plot(self, x_range=None):
        """Visualize the normal distribution"""
        if x_range is None:
            x_range = [self.mu - 4*self.sigma, self.mu + 4*self.sigma]
        
        x = np.linspace(x_range[0], x_range[1], 1000)
        y = [self.pdf(xi) for xi in x]
        
        plt.figure(figsize=(10, 6))
        plt.plot(x, y, ''b-'', linewidth=2)
        plt.fill_between(x, y, alpha=0.3)
        plt.axvline(self.mu, color=''r'', linestyle=''--'', label=f''μ={self.mu}'')
        plt.axvline(self.mu - self.sigma, color=''g'', linestyle=''--'', alpha=0.5)
        plt.axvline(self.mu + self.sigma, color=''g'', linestyle=''--'', alpha=0.5)
        plt.title(f''Normal Distribution (μ={self.mu}, σ={self.sigma})'')
        plt.xlabel(''x'')
        plt.ylabel(''Probability Density'')
        plt.legend()
        plt.grid(True, alpha=0.3)
        plt.show()

# Test your implementations
binom = Binomial(10, 0.3)
print(f"Binomial(10, 0.3) mean: {binom.mean()}")
print(f"Binomial(10, 0.3) variance: {binom.variance()}")
print(f"P(X = 3): {binom.pmf(3)}")

norm = Normal(0, 1)
print(f"\\nStandard Normal mean: {norm.mean()}")
print(f"Standard Normal variance: {norm.variance()}")
norm.plot()

# Generate and visualize samples
samples = norm.sample(10000)
plt.hist(samples, bins=50, density=True, alpha=0.7, label=''Samples'')
x = np.linspace(-4, 4, 100)
plt.plot(x, [norm.pdf(xi) for xi in x], ''r-'', label=''True PDF'')
plt.legend()
plt.show()
```

## Central Limit Theorem Demo

Implement a demonstration of the CLT:

```python
def demonstrate_clt(distribution, sample_size, num_samples):
    """Show that sample means approach normal distribution"""
    # TODO: 
    # 1. Generate many samples of given size
    # 2. Calculate mean of each sample
    # 3. Plot histogram of sample means
    # 4. Overlay theoretical normal distribution
    pass
```

## Hints

1. **Binomial PMF**: Use factorial for combinations
2. **Normal PDF**: Remember to normalize by √(2πσ²)
3. **Sampling**: Use inverse transform or Box-Muller method
4. **CLT**: Sample means converge to normal regardless of original distribution

## Success Criteria

Your implementation is complete when:
- ✅ PMF/PDF calculations are correct
- ✅ Sampling generates proper distributions
- ✅ Mean and variance match theoretical values
- ✅ Visualizations clearly show distribution shapes
- ✅ CLT demonstration works

Keep exploring! Try implementing more distributions like Poisson or Exponential.'
WHERE course_id = '550e8400-e29b-41d4-a716-446655440003'
AND chapter_number = 1;