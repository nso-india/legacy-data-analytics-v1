# Use Node.js 20 with full build tools
FROM node:20-bullseye

# Set working directory
WORKDIR /app/frontend

# Install system dependencies and update npm
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/* \
    && npm install -g npm@latest

# Copy package files first
COPY package*.json ./
COPY packages/ ./packages/

# Install main dependencies first (this includes @sveltejs/adapter-node)
RUN npm cache clean --force && \
    npm install --include=dev --legacy-peer-deps

# Install and build packages
RUN cd packages/docling-core && \
    npm cache clean --force && \
    npm install --legacy-peer-deps && \
    npm run build

RUN cd packages/docling-components && \
    npm cache clean --force && \
    npm install --legacy-peer-deps && \
    npm run build

# Copy source code
COPY . .

# Build the application for production
RUN npm run build

# Expose port
EXPOSE 3001

# Start the Node.js application
CMD ["node", "build"]