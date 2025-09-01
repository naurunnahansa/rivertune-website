#!/bin/bash

# Rivertune Games - One-Shot Deployment Script
# This script deploys the Rivertune website to an EC2 instance
# Usage: ./deploy.sh <EC2_IP> <PEM_FILE_PATH> [DOMAIN_NAME]

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[✓]${NC} $1"
}

print_error() {
    echo -e "${RED}[✗]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[!]${NC} $1"
}

# Check arguments
if [ $# -lt 2 ]; then
    echo "Usage: $0 <EC2_IP> <PEM_FILE_PATH> [DOMAIN_NAME]"
    echo "Example: $0 18.204.111.251 ./haritha-plants.pem rivertunegames.com"
    exit 1
fi

EC2_IP=$1
PEM_FILE=$2
DOMAIN=${3:-""}
EC2_USER="ec2-user"

# Verify PEM file exists
if [ ! -f "$PEM_FILE" ]; then
    print_error "PEM file not found: $PEM_FILE"
    exit 1
fi

# Set correct permissions for PEM file
chmod 400 "$PEM_FILE"
print_status "PEM file permissions set"

# Test SSH connection
print_status "Testing SSH connection to $EC2_IP..."
ssh -o ConnectTimeout=10 -o StrictHostKeyChecking=no -i "$PEM_FILE" "$EC2_USER@$EC2_IP" "echo 'SSH connection successful'" || {
    print_error "Failed to connect to EC2 instance"
    exit 1
}

print_status "Connected to EC2 instance"

# Install required packages on EC2
print_status "Installing Docker and dependencies on EC2..."
ssh -i "$PEM_FILE" "$EC2_USER@$EC2_IP" << 'ENDSSH'
    set -e
    
    # Update system
    sudo yum update -y
    
    # Install Docker if not installed
    if ! command -v docker &> /dev/null; then
        sudo yum install -y docker git
        sudo systemctl start docker
        sudo systemctl enable docker
        sudo usermod -aG docker ec2-user
        echo "Docker installed successfully"
    else
        echo "Docker already installed"
    fi
    
    # Install Docker Compose if not installed
    if ! command -v docker-compose &> /dev/null; then
        sudo curl -L "https://github.com/docker/compose/releases/download/v2.24.0/docker-compose-linux-x86_64" -o /usr/local/bin/docker-compose
        sudo chmod +x /usr/local/bin/docker-compose
        echo "Docker Compose installed successfully"
    else
        echo "Docker Compose already installed"
    fi
    
    # Create app directory
    mkdir -p ~/rivertune-app
ENDSSH

print_status "Dependencies installed on EC2"

# Create tar archive of the application
print_status "Creating application archive..."
cd "$(dirname "$0")"
tar -czf rivertune-deploy.tar.gz \
    --exclude=node_modules \
    --exclude=.git \
    --exclude=frontend/node_modules \
    --exclude=backend/node_modules \
    --exclude=frontend/dist \
    --exclude=backend/data \
    --exclude=backend/dist \
    --exclude=*.tar.gz \
    --exclude=*.pem \
    --exclude=.env \
    --exclude=.env.local \
    fullstack-app/

print_status "Application archive created"

# Copy application to server
print_status "Copying application to server..."
scp -i "$PEM_FILE" rivertune-deploy.tar.gz "$EC2_USER@$EC2_IP:~/rivertune-app/"

# Extract and configure on server
print_status "Configuring application on server..."
ssh -i "$PEM_FILE" "$EC2_USER@$EC2_IP" << ENDSSH
    set -e
    cd ~/rivertune-app
    
    # Clean previous deployment if exists
    rm -rf *.md *.yml *.json Dockerfile Caddyfile backend frontend scripts SOPs supabase docker
    
    # Extract application
    tar -xzf rivertune-deploy.tar.gz
    mv fullstack-app/* . 2>/dev/null || cp -r fullstack-app/* .
    rm -rf fullstack-app rivertune-deploy.tar.gz
    
    # Create .dockerignore if it doesn't exist
    cat > .dockerignore << 'EOF'
node_modules
frontend/node_modules
backend/node_modules
frontend/dist
backend/data
.env
.env.local
.git
.gitignore
*.log
.DS_Store
docker-compose.yml
.dockerignore
EOF
    
    echo "Application extracted and configured"
ENDSSH

# Configure Caddyfile with domain if provided
if [ -n "$DOMAIN" ]; then
    print_status "Configuring Caddy with domain: $DOMAIN"
    ssh -i "$PEM_FILE" "$EC2_USER@$EC2_IP" << ENDSSH
        cd ~/rivertune-app
        cat > Caddyfile << 'EOF'
# Rivertune Games production configuration
$DOMAIN {
    reverse_proxy app:3000
    encode gzip
    
    # Security headers
    header {
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        X-XSS-Protection "1; mode=block"
        Referrer-Policy "strict-origin-when-cross-origin"
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
    }
    
    # Logging
    log {
        output file /var/log/caddy/access.log
        format console
    }
}

# Redirect www to non-www
www.$DOMAIN {
    redir https://$DOMAIN{uri} permanent
}

# Also serve on IP for testing (HTTP only)
:80 {
    reverse_proxy app:3000
    encode gzip
}
EOF
        echo "Caddyfile configured for $DOMAIN"
ENDSSH
else
    print_status "Configuring Caddy without domain (HTTP only)"
    ssh -i "$PEM_FILE" "$EC2_USER@$EC2_IP" << 'ENDSSH'
        cd ~/rivertune-app
        cat > Caddyfile << 'EOF'
# Rivertune Games HTTP-only configuration
:80 {
    reverse_proxy app:3000
    encode gzip
    
    # Security headers
    header {
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        X-XSS-Protection "1; mode=block"
        Referrer-Policy "strict-origin-when-cross-origin"
    }
}
EOF
        echo "Caddyfile configured for HTTP only"
ENDSSH
fi

# Build and start Docker containers
print_status "Building and starting Docker containers..."
ssh -i "$PEM_FILE" "$EC2_USER@$EC2_IP" << 'ENDSSH'
    set -e
    cd ~/rivertune-app
    
    # Stop existing containers if running
    sudo docker-compose down 2>/dev/null || true
    
    # Build and start containers
    sudo docker-compose build --no-cache
    sudo docker-compose up -d
    
    # Wait for containers to be healthy
    sleep 5
    
    # Check container status
    sudo docker ps
    
    echo "Containers started successfully"
ENDSSH

# Verify deployment
print_status "Verifying deployment..."
sleep 3

# Test HTTP access
HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" -m 10 "http://$EC2_IP" || echo "000")

if [ "$HTTP_STATUS" = "200" ] || [ "$HTTP_STATUS" = "308" ]; then
    print_status "Deployment successful!"
    echo ""
    print_status "Your application is now accessible at:"
    echo "  - http://$EC2_IP"
    if [ -n "$DOMAIN" ]; then
        echo "  - https://$DOMAIN (SSL certificate may take a few minutes to provision)"
        echo "  - https://www.$DOMAIN (redirects to non-www)"
    fi
    echo ""
    print_status "Admin dashboard: http://$EC2_IP/admin"
    echo "  Password: rivertune-admin-2024"
    echo ""
    print_warning "Important: Make sure ports 80 and 443 are open in your EC2 security group!"
else
    print_error "Deployment verification failed (HTTP status: $HTTP_STATUS)"
    print_warning "The application may still be starting up. Please check:"
    echo "  1. EC2 security group allows inbound traffic on ports 80 and 443"
    echo "  2. Run: ssh -i $PEM_FILE $EC2_USER@$EC2_IP 'sudo docker logs rivertune-app'"
    echo "  3. Run: ssh -i $PEM_FILE $EC2_USER@$EC2_IP 'sudo docker logs rivertune-caddy'"
fi

# Clean up local tar file
rm -f rivertune-deploy.tar.gz
print_status "Cleanup completed"

echo ""
print_status "Deployment script finished!"
print_status "To manage the deployment, SSH into the server:"
echo "  ssh -i $PEM_FILE $EC2_USER@$EC2_IP"
echo ""
echo "Useful commands on the server:"
echo "  cd ~/rivertune-app"
echo "  sudo docker-compose logs -f        # View logs"
echo "  sudo docker-compose restart        # Restart containers"
echo "  sudo docker-compose down           # Stop containers"
echo "  sudo docker-compose up -d          # Start containers"