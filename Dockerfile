# ----------------------
# Stage 1: Builder
# ----------------------
FROM node:18-alpine AS builder

WORKDIR /app

# Install dependencies only when needed
COPY package*.json ./
RUN npm ci

# Copy all files
COPY . .

# Build the Next.js app
RUN npm run build


# ----------------------
# Stage 2: Runner
# ----------------------
FROM node:18-alpine AS runner

WORKDIR /app

ENV NODE_ENV production

# Copy only necessary files from builder
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/next.config.mjs ./next.config.mjs

# Use non-root user for security
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
USER appuser

# Expose port
EXPOSE 3000

# Start Next.js in production mode
CMD ["npm", "start"]
