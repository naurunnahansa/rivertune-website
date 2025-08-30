-- Seed data for Melynoise courses
-- This creates initial math courses for the platform

-- Insert sample courses
INSERT INTO public.courses (id, course_name, description, difficulty_level, estimated_hours, is_published) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 
   'Introduction to Linear Algebra with Python', 
   'Learn the fundamentals of linear algebra through hands-on Python programming. Build intuition for vectors, matrices, and transformations by implementing them from scratch.',
   'beginner', 
   20, 
   true),
  
  ('550e8400-e29b-41d4-a716-446655440002', 
   'Calculus Fundamentals with Code', 
   'Master differential and integral calculus by implementing numerical methods. Visualize derivatives, integrals, and limits through interactive Python examples.',
   'intermediate', 
   25, 
   true),
  
  ('550e8400-e29b-41d4-a716-446655440003', 
   'Statistics and Probability through Programming', 
   'Explore statistics and probability distributions by simulating real-world scenarios. Build your own statistical tests and visualizations.',
   'beginner', 
   15, 
   true);

-- Insert chapters for Linear Algebra course
INSERT INTO public.chapters (course_id, chapter_number, chapter_name, chapter_content_markdown, learning_objectives) VALUES
  ('550e8400-e29b-41d4-a716-446655440001', 1, 'Vectors and Operations',
   E'# Vectors and Operations\n\n## Introduction\nVectors are the building blocks of linear algebra. In this chapter, we''ll implement vectors as Python lists and NumPy arrays.\n\n## Learning Goals\n- Understand vectors as ordered lists of numbers\n- Implement vector addition and scalar multiplication\n- Calculate dot products and vector norms\n\n## Your Task\nImplement a `Vector` class with basic operations. The AI tutor will guide you through each step.\n\n```python\n# Start by creating a Vector class\nclass Vector:\n    def __init__(self, components):\n        # Your code here\n        pass\n```',
   '["Create vector objects", "Implement vector addition", "Calculate dot products", "Understand vector magnitude"]'::jsonb),
  
  ('550e8400-e29b-41d4-a716-446655440001', 2, 'Matrices and Transformations',
   E'# Matrices and Transformations\n\n## Introduction\nMatrices represent linear transformations. We''ll build our understanding by implementing matrix operations from scratch.\n\n## Learning Goals\n- Represent matrices as 2D arrays\n- Implement matrix multiplication\n- Understand matrices as transformations\n- Apply transformations to vectors\n\n## Your Task\nCreate a `Matrix` class that can multiply with vectors and other matrices.',
   '["Create matrix objects", "Implement matrix multiplication", "Apply transformations", "Visualize transformations"]'::jsonb),
  
  ('550e8400-e29b-41d4-a716-446655440001', 3, 'Eigenvalues and Eigenvectors',
   E'# Eigenvalues and Eigenvectors\n\n## Introduction\nDiscover the special vectors that don''t change direction under transformation.\n\n## Learning Goals\n- Understand eigenvalues conceptually\n- Implement power iteration method\n- Find eigenvectors numerically\n- Applications in data science\n\n## Your Task\nImplement the power iteration algorithm to find dominant eigenvalues.',
   '["Understand eigenvalues", "Implement power iteration", "Find eigenvectors", "Apply to PCA"]'::jsonb);

-- Insert chapters for Calculus course
INSERT INTO public.chapters (course_id, chapter_number, chapter_name, chapter_content_markdown, learning_objectives) VALUES
  ('550e8400-e29b-41d4-a716-446655440002', 1, 'Numerical Derivatives',
   E'# Numerical Derivatives\n\n## Introduction\nLearn calculus by approximating derivatives numerically and visualizing rate of change.\n\n## Learning Goals\n- Understand derivatives as rates of change\n- Implement forward, backward, and central differences\n- Visualize derivatives of functions\n- Handle numerical errors\n\n## Your Task\nImplement different methods for numerical differentiation and compare their accuracy.',
   '["Calculate numerical derivatives", "Compare approximation methods", "Visualize derivatives", "Understand errors"]'::jsonb),
  
  ('550e8400-e29b-41d4-a716-446655440002', 2, 'Numerical Integration',
   E'# Numerical Integration\n\n## Introduction\nCompute areas under curves using various numerical integration techniques.\n\n## Learning Goals\n- Implement Riemann sums\n- Code trapezoidal rule\n- Implement Simpson''s rule\n- Compare accuracy and efficiency\n\n## Your Task\nBuild a numerical integration toolkit and test it on various functions.',
   '["Implement Riemann sums", "Code trapezoidal rule", "Apply Simpson''s rule", "Analyze convergence"]'::jsonb);

-- Insert chapters for Statistics course
INSERT INTO public.chapters (course_id, chapter_number, chapter_name, chapter_content_markdown, learning_objectives) VALUES
  ('550e8400-e29b-41d4-a716-446655440003', 1, 'Probability Distributions',
   E'# Probability Distributions\n\n## Introduction\nExplore probability distributions by generating random samples and visualizing them.\n\n## Learning Goals\n- Generate random samples\n- Implement probability mass/density functions\n- Visualize distributions\n- Calculate expected values and variance\n\n## Your Task\nCreate a library for working with common probability distributions.',
   '["Generate random samples", "Calculate PMF/PDF", "Visualize distributions", "Compute statistics"]'::jsonb),
  
  ('550e8400-e29b-41d4-a716-446655440003', 2, 'Hypothesis Testing',
   E'# Hypothesis Testing\n\n## Introduction\nLearn statistical inference by implementing hypothesis tests from scratch.\n\n## Learning Goals\n- Understand null and alternative hypotheses\n- Implement t-tests\n- Calculate p-values\n- Simulate test statistics\n\n## Your Task\nBuild a hypothesis testing framework and apply it to real datasets.',
   '["Formulate hypotheses", "Implement t-tests", "Calculate p-values", "Interpret results"]'::jsonb);