# LearnBridge Deployment Guide

## Quick Start (Development)

```bash
git clone <repo-url>
cd LearnBridge
cp .env.example .env
# Edit .env — set GEMINI_API_KEY at minimum
docker compose up --build
# Wait for all services to start
# Run seed: docker compose exec backend npx prisma db seed
```

## Production Deployment

### Prerequisites
- VPS with 4GB+ RAM, 2+ CPU cores
- Docker and Docker Compose installed
- Domain name with SSL certificate

### Steps

1. **Clone and configure:**
   ```bash
   git clone <repo-url>
   cd LearnBridge
   cp .env.example .env
   ```

2. **Edit .env for production:**
   ```
   NODE_ENV=production
   JWT_SECRET=<generate-random-64-char-string>
   JWT_REFRESH_SECRET=<generate-different-random-64-char-string>
   GEMINI_API_KEY=<your-key>
   # Or for Vertex AI:
   GEMINI_BACKEND=vertex
   GOOGLE_CLOUD_PROJECT=<project-id>
   ```

3. **Build and start:**
   ```bash
   docker compose up -d --build
   ```

4. **Run migrations and seed:**
   ```bash
   docker compose exec backend npx prisma migrate deploy
   docker compose exec backend npx prisma db seed
   ```

5. **Nginx reverse proxy (recommended):**
   ```nginx
   server {
       listen 80;
       server_name learnbridge.example.com;
       return 301 https://$server_name$request_uri;
   }

   server {
       listen 443 ssl http2;
       server_name learnbridge.example.com;

       ssl_certificate /etc/letsencrypt/live/learnbridge.example.com/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/learnbridge.example.com/privkey.pem;

       # Teacher portal
       location / {
           proxy_pass http://localhost:5173;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }

       # Student portal
       location /student/ {
           proxy_pass http://localhost:5174/;
           proxy_set_header Host $host;
       }

       # API
       location /api/ {
           proxy_pass http://localhost:3000/api/;
           proxy_set_header Host $host;
           client_max_body_size 50M;
       }

       location /health {
           proxy_pass http://localhost:3000/health;
       }
   }
   ```

6. **SSL with Let's Encrypt:**
   ```bash
   certbot --nginx -d learnbridge.example.com
   ```

### Backup Strategy

```bash
# Database backup
docker compose exec postgres pg_dump -U learnbridge learnbridge > backup_$(date +%Y%m%d).sql

# MinIO data
docker compose exec minio mc mirror /data /backup

# Restore
docker compose exec -T postgres psql -U learnbridge learnbridge < backup_20260424.sql
```

### Monitoring

- Health check: `curl https://learnbridge.example.com/health`
- MinIO console: port 9001 (internal only)
- Swagger docs: `https://learnbridge.example.com/api/docs`

### Environment Variables Reference

See `.env.example` for all variables with documentation.
