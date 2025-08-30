#!/bin/bash

# Setup script for Canvas Docker environment

echo "🚀 Setting up Canvas Docker environment..."

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed or not in PATH"
    echo "Please install Docker Desktop from: https://www.docker.com/products/docker-desktop"
    echo ""
    echo "On macOS, you can install with Homebrew:"
    echo "  brew install --cask docker"
    echo ""
    echo "After installation:"
    echo "1. Open Docker Desktop from Applications"
    echo "2. Complete the Docker setup wizard"
    echo "3. Wait for Docker to start (whale icon in menu bar)"
    echo "4. Run this script again"
    exit 1
fi

# Check if Docker daemon is running
if ! docker info &> /dev/null; then
    echo "❌ Docker daemon is not running"
    echo "Please start Docker Desktop and wait for it to be ready"
    exit 1
fi

echo "✅ Docker is installed and running"

# Build the Canvas Docker image
echo "🔨 Building Canvas Docker image..."
cd "$(dirname "$0")/.."

if [ -f "docker/canvas/Dockerfile" ]; then
    docker build -t melynoise/canvas:latest docker/canvas/
    if [ $? -eq 0 ]; then
        echo "✅ Canvas Docker image built successfully"
    else
        echo "❌ Failed to build Canvas Docker image"
        exit 1
    fi
else
    echo "❌ Dockerfile not found at docker/canvas/Dockerfile"
    exit 1
fi

# Create canvas workspaces directory if it doesn't exist
if [ ! -d "canvas-workspaces" ]; then
    mkdir -p canvas-workspaces
    echo "✅ Created canvas-workspaces directory"
fi

# Display Docker info
echo ""
echo "📊 Docker Information:"
docker version --format "Docker version: {{.Server.Version}}"
docker images melynoise/canvas:latest --format "Image: {{.Repository}}:{{.Tag}} ({{.Size}})"

echo ""
echo "🎉 Canvas Docker environment is ready!"
echo ""
echo "To test the Canvas container manually:"
echo "  docker run -it --rm melynoise/canvas:latest"
echo ""
echo "To start the application:"
echo "  npm run dev"