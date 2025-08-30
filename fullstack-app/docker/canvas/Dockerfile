# Multi-language development environment for Canvas
FROM ubuntu:22.04

# Prevent interactive prompts during package installation
ENV DEBIAN_FRONTEND=noninteractive

# Install system dependencies and development tools
RUN apt-get update && apt-get install -y \
    # Basic tools
    curl \
    wget \
    git \
    vim \
    nano \
    unzip \
    build-essential \
    software-properties-common \
    # Python
    python3 \
    python3-pip \
    python3-venv \
    python3-dev \
    # Node.js setup
    ca-certificates \
    gnupg \
    # Additional dev tools
    openssh-client \
    && rm -rf /var/lib/apt/lists/*

# Create python symlink for convenience
RUN ln -s /usr/bin/python3 /usr/bin/python && \
    ln -s /usr/bin/pip3 /usr/bin/pip

# Install Node.js 20.x
RUN mkdir -p /etc/apt/keyrings && \
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg && \
    echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" | tee /etc/apt/sources.list.d/nodesource.list && \
    apt-get update && \
    apt-get install -y nodejs && \
    rm -rf /var/lib/apt/lists/*

# Upgrade pip first
RUN python3 -m pip install --upgrade pip

# Install common Python packages
RUN pip3 install --no-cache-dir \
    numpy \
    pandas \
    matplotlib \
    seaborn \
    scipy \
    scikit-learn \
    requests \
    beautifulsoup4 \
    flask \
    django \
    fastapi \
    uvicorn \
    jupyter \
    ipython \
    pytest \
    black \
    pylint \
    python-dotenv

# Install common npm packages globally
RUN npm install -g \
    typescript \
    ts-node \
    nodemon \
    create-react-app \
    vite \
    @vue/cli

# Create a non-root user for running code
RUN useradd -m -s /bin/bash canvas-user

# Set up workspace directory
RUN mkdir -p /workspace && \
    chown -R canvas-user:canvas-user /workspace

# Configure git
RUN git config --global user.email "canvas@melynoise.com" && \
    git config --global user.name "Canvas User" && \
    git config --global init.defaultBranch main

# Set working directory
WORKDIR /workspace

# Switch to non-root user
USER canvas-user

# Set up bash prompt
RUN echo 'export PS1="\[\033[01;32m\]canvas@melynoise\[\033[00m\]:\[\033[01;34m\]\w\[\033[00m\]$ "' >> ~/.bashrc

# Add Python to PATH and set PYTHONPATH
ENV PATH="/home/canvas-user/.local/bin:${PATH}"
ENV PYTHONPATH="/workspace:${PYTHONPATH}"

# Verify Python installation
RUN python --version && pip --version

# Default command
CMD ["/bin/bash"]