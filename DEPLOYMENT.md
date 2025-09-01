# 🚀 Rivertune Games - Deployment Guide

## One-Shot Deployment Script

Deploy your Rivertune Games website to an EC2 instance with a single command!

## Prerequisites

1. **EC2 Instance** running Amazon Linux 2023 (or similar)
2. **Security Group** with ports 80 and 443 open for inbound traffic
3. **PEM file** for SSH access to the EC2 instance
4. **Domain name** (optional) pointed to your EC2 IP address

## Quick Deploy

```bash
# Make the script executable
chmod +x deploy.sh

# Deploy with domain (for HTTPS)
./deploy.sh <EC2_IP> <PEM_FILE> <DOMAIN>

# Example:
./deploy.sh 18.204.111.251 ./haritha-plants.pem rivertunegames.com

# Deploy without domain (HTTP only)
./deploy.sh <EC2_IP> <PEM_FILE>
```

## What the Script Does

1. ✅ **Configures SSH** - Sets proper permissions for PEM file
2. ✅ **Installs Dependencies** - Docker, Docker Compose, Git
3. ✅ **Packages Application** - Creates optimized deployment archive
4. ✅ **Configures Caddy** - Sets up HTTPS with Let's Encrypt (if domain provided)
5. ✅ **Builds & Deploys** - Builds Docker images and starts containers
6. ✅ **Verifies Deployment** - Checks that the site is accessible

## Post-Deployment

### Access Your Site

- **With Domain**: 
  - `https://yourdomain.com` (SSL enabled)
  - `https://www.yourdomain.com` (redirects to non-www)
  
- **Without Domain**:
  - `http://YOUR_EC2_IP`

### Admin Dashboard

Access at: `http://YOUR_SITE/admin`
- Default password: `rivertune-admin-2024`

### SSH Management

```bash
# SSH into server
ssh -i <PEM_FILE> ec2-user@<EC2_IP>

# Navigate to app directory
cd ~/rivertune-app

# View logs
sudo docker-compose logs -f

# View specific service logs
sudo docker logs rivertune-app
sudo docker logs rivertune-caddy

# Restart services
sudo docker-compose restart

# Stop services
sudo docker-compose down

# Start services
sudo docker-compose up -d

# Rebuild and deploy updates
sudo docker-compose build --no-cache
sudo docker-compose up -d
```

## Manual Deployment Steps

If you prefer to deploy manually:

### 1. Install Docker on EC2

```bash
sudo yum update -y
sudo yum install -y docker git
sudo systemctl start docker
sudo systemctl enable docker
sudo usermod -aG docker ec2-user
```

### 2. Install Docker Compose

```bash
sudo curl -L "https://github.com/docker/compose/releases/download/v2.24.0/docker-compose-linux-x86_64" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

### 3. Clone Repository

```bash
git clone https://github.com/naurunnahansa/rivertune-website.git
cd rivertune-website/fullstack-app
```

### 4. Configure Caddyfile

Edit `Caddyfile` to include your domain (if applicable).

### 5. Build and Run

```bash
sudo docker-compose build
sudo docker-compose up -d
```

## Troubleshooting

### Site Not Accessible

1. **Check Security Group**: Ensure ports 80 and 443 are open
2. **Check Container Status**: `sudo docker ps`
3. **Check Logs**: `sudo docker-compose logs`

### SSL Certificate Issues

- Caddy automatically obtains SSL certificates from Let's Encrypt
- Ensure your domain DNS points to the EC2 IP
- Check Caddy logs: `sudo docker logs rivertune-caddy`

### Application Errors

- Check app logs: `sudo docker logs rivertune-app`
- Verify environment variables are set correctly
- Check database connectivity

### Port Already in Use

```bash
# Find process using port
sudo lsof -i :80
sudo lsof -i :443

# Kill process if needed
sudo kill -9 <PID>
```

## Database Management

The application uses SQLite for data storage.

### Access Database

```bash
# SSH into server
ssh -i <PEM_FILE> ec2-user@<EC2_IP>

# Access SQLite database
cd ~/rivertune-app/data
sqlite3 rivertune.db

# View tables
.tables

# Query data
SELECT * FROM contact_submissions;
SELECT * FROM newsletter_subscriptions;
```

### Backup Database

```bash
# Create backup
cp ~/rivertune-app/data/rivertune.db ~/rivertune-backup-$(date +%Y%m%d).db

# Download backup to local
scp -i <PEM_FILE> ec2-user@<EC2_IP>:~/rivertune-backup-*.db ./
```

## Environment Variables

Create a `.env` file in the backend directory for custom configuration:

```env
NODE_ENV=production
PORT=3000
FRONTEND_URL=https://yourdomain.com
```

## Security Recommendations

1. **Change Admin Password**: Update the admin dashboard password
2. **Enable Firewall**: Use AWS Security Groups effectively
3. **Regular Updates**: Keep Docker and dependencies updated
4. **SSL/TLS**: Always use HTTPS in production
5. **Backup Data**: Regular database backups
6. **Monitor Logs**: Check logs regularly for issues

## Support

For issues or questions:
- Check logs: `sudo docker-compose logs`
- Review this guide
- Check the [GitHub repository](https://github.com/naurunnahansa/rivertune-website)

---

**Note**: This deployment script has been tested on Amazon Linux 2023. Adjustments may be needed for other Linux distributions.