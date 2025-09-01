# Multi-stage build for production
FROM node:20-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./
COPY frontend/package*.json ./frontend/
COPY backend/package*.json ./backend/

# Install all dependencies (including dev) for building
RUN npm ci
RUN cd frontend && npm ci
RUN cd backend && npm ci

# Copy source code
COPY . .

# Build frontend (skip TypeScript checking)
RUN cd frontend && npx vite build

# Build backend
RUN cd backend && npm run build

# Production stage
FROM node:20-alpine

WORKDIR /app

# Install production dependencies
COPY package*.json ./
COPY backend/package*.json ./backend/
RUN npm ci --only=production
RUN cd backend && npm ci --only=production

# Copy backend code
COPY backend ./backend

# Copy built frontend from builder stage
COPY --from=builder /app/frontend/dist ./frontend/dist

# Copy built backend from builder stage
COPY --from=builder /app/backend/dist ./backend/dist

# Create data directory for SQLite
RUN mkdir -p /app/backend/data

EXPOSE 3000

# Start the backend server
CMD ["npm", "run", "start:backend"]