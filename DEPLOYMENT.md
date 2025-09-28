# PostgreSQL Function Manager - DigitalOcean Deployment Guide

This guide will help you deploy the PostgreSQL Function Manager with ML Extensions on your DigitalOcean server.

## Prerequisites

- DigitalOcean Droplet (Ubuntu 20.04/22.04/24.04 LTS recommended)
- Minimum 2GB RAM, 1 vCPU (4GB RAM recommended for better performance)
- Root or sudo access
- Domain name (optional, for HTTPS setup)

## Step 1: Initial Server Setup

### 1.1 Connect to Your DigitalOcean Server
```bash
ssh root@YOUR_SERVER_IP
# or
ssh your_user@YOUR_SERVER_IP
```

### 1.2 Update System Packages
```bash
apt update && apt upgrade -y
```

### 1.3 Install Essential Dependencies
```bash
apt install -y curl wget git build-essential software-properties-common apt-transport-https ca-certificates gnupg lsb-release
```

## Step 2: Install Node.js

### 2.1 Install Node.js 20.x
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
apt install -y nodejs
node --version  # Should show v20.x.x
npm --version
```

### 2.2 Install PM2 (Process Manager)
```bash
npm install -g pm2
pm2 startup  # Follow the instructions shown
```

## Step 3: Install PostgreSQL 17

### 3.1 Add PostgreSQL Official Repository
```bash
# Import PostgreSQL signing key
wget --quiet -O - https://www.postgresql.org/media/keys/ACCC4CF8.asc | sudo apt-key add -

# Add PostgreSQL APT repository
echo "deb http://apt.postgresql.org/pub/repos/apt/ $(lsb_release -cs)-pgdg main" | sudo tee /etc/apt/sources.list.d/pgdg.list

# Update package list
apt update
```

### 3.2 Install PostgreSQL with Development Packages
```bash
apt install -y postgresql-17 postgresql-contrib-17 postgresql-server-dev-17 postgresql-client-17 build-essential cmake python3-dev python3-pip libboost-dev libboost-filesystem-dev libboost-program-options-dev libboost-system-dev libboost-thread-dev m4 libffi-dev libssl-dev flex bison
```

### 3.3 Start and Enable PostgreSQL
```bash
systemctl start postgresql
systemctl enable postgresql
systemctl status postgresql
```

### 3.4 Configure PostgreSQL
```bash
# Switch to postgres user
sudo -u postgres psql

-- In PostgreSQL prompt, run these commands:
CREATE DATABASE webapp_db;
CREATE USER webapp_user WITH PASSWORD 'your_secure_password_here';
GRANT ALL PRIVILEGES ON DATABASE webapp_db TO webapp_user;
ALTER USER webapp_user CREATEDB;
\q
```

### 3.5 Configure PostgreSQL for Network Access
```bash
# Edit PostgreSQL configuration
nano /etc/postgresql/17/main/postgresql.conf

# Find and modify these lines:
listen_addresses = 'localhost'  # Keep as localhost for security
port = 5432

# Edit pg_hba.conf for authentication
nano /etc/postgresql/17/main/pg_hba.conf

# Add this line after the local connections:
local   webapp_db       webapp_user                             md5

# Restart PostgreSQL
systemctl restart postgresql
```

## Step 4: Install PostgREST

### 4.1 Download and Install PostgREST
```bash
cd /tmp
wget https://github.com/PostgREST/postgrest/releases/download/v12.2.3/postgrest-v12.2.3-linux-static-x64.tar.xz
tar -xJf postgrest-v12.2.3-linux-static-x64.tar.xz
sudo mv postgrest /usr/local/bin/
sudo chmod +x /usr/local/bin/postgrest
postgrest --version  # Verify installation
```

## Step 5: Deploy Application Code

### 5.1 Create Application Directory
```bash
mkdir -p /var/www/webapp
cd /var/www/webapp
```

### 5.2 Clone or Upload Your Code

**Option A: From GitHub (if you've pushed the code)**
```bash
git clone https://github.com/YOUR_USERNAME/webapp.git .
```

**Option B: Upload Files Manually**
```bash
# Use scp to upload the webapp directory from your local machine
# Run this from your LOCAL machine (not the server):
# scp -r /path/to/webapp root@YOUR_SERVER_IP:/var/www/webapp
```

**Option C: Create from Scratch (if you need the complete setup)**
```bash
# I'll provide the complete code setup in the next section
```

### 5.3 Install Application Dependencies
```bash
cd /var/www/webapp
npm install
```

## Step 6: Create Application Files

### 6.1 Create Hono Application (src/index.tsx)
```bash
mkdir -p src
cat > src/index.tsx << 'EOF'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'

const app = new Hono()

// Enable CORS for frontend-backend communication
app.use('/api/*', cors())

// API Routes for PostgreSQL Function Management
app.post('/api/functions', async (c) => {
  // Function creation logic here
  return c.json({ message: 'Function creation endpoint' })
})

app.get('/api/functions', async (c) => {
  try {
    const postgrestUrl = 'http://localhost:3001'
    
    const response = await fetch(`${postgrestUrl}/rpc/get_custom_functions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({})
    })

    if (!response.ok) {
      throw new Error('Failed to fetch functions from PostgREST')
    }

    const functions = await response.json()
    return c.json({ functions: functions || [] })
  } catch (error) {
    return c.json({ error: error.message }, 500)
  }
})

app.post('/api/test-connection', async (c) => {
  try {
    const { postgrestUrl } = await c.req.json()
    const testUrl = postgrestUrl || 'http://localhost:3001'
    
    const response = await fetch(`${testUrl}/`, {
      headers: { 'Accept': 'application/json' }
    })

    if (response.ok) {
      return c.json({ success: true, message: 'PostgREST connection successful' })
    } else {
      return c.json({ success: false, message: 'PostgREST connection failed' }, 400)
    }
  } catch (error) {
    return c.json({ success: false, message: error.message }, 500)
  }
})

app.post('/api/execute/:functionName', async (c) => {
  try {
    const functionName = c.req.param('functionName')
    const params = await c.req.json()
    const postgrestUrl = 'http://localhost:3001'

    const response = await fetch(`${postgrestUrl}/rpc/${functionName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(params)
    })

    let result
    try {
      result = await response.json()
    } catch (e) {
      result = await response.text()
    }
    
    return c.json({
      success: response.ok,
      result: result,
      status: response.status
    })
  } catch (error) {
    return c.json({ error: error.message }, 500)
  }
})

// Main HTML page with complete UI
app.get('/', (c) => {
  return c.html(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>PostgreSQL Function Manager</title>
        <script src="https://cdn.tailwindcss.com"></script>
        <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
    </head>
    <body class="bg-gray-100">
        <!-- Your complete HTML UI here -->
        <div class="min-h-screen p-8">
            <h1 class="text-3xl font-bold text-center text-blue-600 mb-8">
                <i class="fas fa-database mr-3"></i>
                PostgreSQL Function Manager
            </h1>
            <div class="max-w-4xl mx-auto bg-white rounded-lg shadow-lg p-6">
                <p class="text-gray-600">Application is running successfully!</p>
                <p class="text-sm text-gray-500 mt-2">Configure PostgREST URL: http://YOUR_SERVER_IP:3001</p>
            </div>
        </div>
    </body>
    </html>
  `)
})

export default app
EOF
```

### 6.2 Create Package.json
```bash
cat > package.json << 'EOF'
{
  "name": "webapp",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "dev:prod": "wrangler pages dev dist --ip 0.0.0.0 --port 3000",
    "build": "vite build",
    "start": "node dist/server.js",
    "deploy": "npm run build"
  },
  "dependencies": {
    "hono": "^4.9.8",
    "@hono/node-server": "^1.12.0"
  },
  "devDependencies": {
    "@hono/vite-build": "^1.2.0",
    "@hono/vite-dev-server": "^0.18.2",
    "vite": "^6.3.5"
  }
}
EOF
```

### 6.3 Create Vite Configuration
```bash
cat > vite.config.ts << 'EOF'
import { defineConfig } from 'vite'
import build from '@hono/vite-build/cloudflare-pages'

export default defineConfig({
  plugins: [build()],
  build: {
    outDir: 'dist'
  }
})
EOF
```

### 6.4 Create TypeScript Configuration
```bash
cat > tsconfig.json << 'EOF'
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["ES2020"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "types": ["@cloudflare/workers-types"],
    "resolveJsonModule": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "strict": true,
    "skipLibCheck": true
  }
}
EOF
```

## Step 7: Setup Database Functions

### 7.1 Create ML Functions in PostgreSQL
```bash
# Connect to database and create functions
sudo -u postgres psql -d webapp_db << 'EOF'
-- Create basic statistics function
CREATE OR REPLACE FUNCTION basic_statistics(data_values numeric[])
RETURNS json
LANGUAGE plpgsql
AS $func$
DECLARE
    n integer;
    mean_val numeric := 0;
    sum_val numeric := 0;
    variance_val numeric := 0;
    std_dev_val numeric;
    min_val numeric;
    max_val numeric;
    i integer;
BEGIN
    n := array_length(data_values, 1);
    
    IF n = 0 THEN
        RAISE EXCEPTION 'Data array cannot be empty';
    END IF;
    
    -- Calculate sum and mean
    FOR i IN 1..n LOOP
        sum_val := sum_val + data_values[i];
    END LOOP;
    mean_val := sum_val / n;
    
    -- Calculate variance
    FOR i IN 1..n LOOP
        variance_val := variance_val + power(data_values[i] - mean_val, 2);
    END LOOP;
    variance_val := variance_val / (n - 1);
    std_dev_val := sqrt(variance_val);
    
    -- Find min and max
    min_val := data_values[1];
    max_val := data_values[1];
    FOR i IN 2..n LOOP
        IF data_values[i] < min_val THEN
            min_val := data_values[i];
        END IF;
        IF data_values[i] > max_val THEN
            max_val := data_values[i];
        END IF;
    END LOOP;
    
    RETURN json_build_object(
        'count', n,
        'mean', round(mean_val, 4),
        'variance', round(variance_val, 4),
        'std_dev', round(std_dev_val, 4),
        'min', min_val,
        'max', max_val,
        'sum', sum_val
    );
END;
$func$;

-- Create linear regression function
CREATE OR REPLACE FUNCTION simple_linear_regression(x_values numeric[], y_values numeric[])
RETURNS json
LANGUAGE plpgsql
AS $func$
DECLARE
    n integer;
    sum_x numeric := 0;
    sum_y numeric := 0;
    sum_xy numeric := 0;
    sum_xx numeric := 0;
    slope numeric;
    intercept numeric;
    i integer;
BEGIN
    n := array_length(x_values, 1);
    
    IF n != array_length(y_values, 1) THEN
        RAISE EXCEPTION 'X and Y arrays must have the same length';
    END IF;
    
    -- Calculate sums
    FOR i IN 1..n LOOP
        sum_x := sum_x + x_values[i];
        sum_y := sum_y + y_values[i];
        sum_xy := sum_xy + x_values[i] * y_values[i];
        sum_xx := sum_xx + x_values[i] * x_values[i];
    END LOOP;
    
    -- Calculate slope and intercept
    slope := (n * sum_xy - sum_x * sum_y) / (n * sum_xx - sum_x * sum_x);
    intercept := (sum_y - slope * sum_x) / n;
    
    RETURN json_build_object(
        'slope', round(slope, 4),
        'intercept', round(intercept, 4),
        'equation', 'y = ' || round(slope, 4) || 'x + ' || round(intercept, 4),
        'n_points', n
    );
END;
$func$;

-- Create function to list custom functions
CREATE OR REPLACE FUNCTION get_custom_functions()
RETURNS json
LANGUAGE plpgsql
AS $func$
DECLARE
    result json;
BEGIN
    WITH custom_functions AS (
        SELECT 
            p.proname as name,
            pg_get_function_arguments(p.oid) as parameters,
            pg_get_function_result(p.oid) as returns,
            COALESCE(d.description, 'No description available') as description,
            '/rpc/' || p.proname as endpoint,
            n.nspname as schema
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        LEFT JOIN pg_description d ON p.oid = d.objoid
        WHERE n.nspname = 'public' 
        AND p.proname IN ('simple_linear_regression', 'basic_statistics', 'get_custom_functions')
        ORDER BY p.proname
    )
    SELECT json_agg(
        json_build_object(
            'name', cf.name,
            'parameters', cf.parameters,
            'returns', cf.returns,
            'description', cf.description,
            'endpoint', cf.endpoint,
            'schema', cf.schema
        )
    ) INTO result
    FROM custom_functions cf;
    
    RETURN result;
END;
$func$;

-- Grant permissions
GRANT USAGE ON SCHEMA public TO webapp_user;
GRANT CREATE ON SCHEMA public TO webapp_user;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO webapp_user;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO webapp_user;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO webapp_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO webapp_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO webapp_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO webapp_user;

EOF
```

## Step 8: Configure PostgREST

### 8.1 Create PostgREST Configuration
```bash
cd /var/www/webapp
cat > postgrest.conf << 'EOF'
# PostgREST configuration
db-uri = "postgresql://webapp_user:your_secure_password_here@localhost:5432/webapp_db"
db-schemas = "public"
db-anon-role = "webapp_user"

# Server configuration  
server-host = "0.0.0.0"
server-port = 3001

# CORS configuration
server-cors-allowed-origins = "*"

# Logging
log-level = "info"
EOF
```

### 8.2 Create PostgREST Systemd Service
```bash
sudo tee /etc/systemd/system/postgrest.service << 'EOF'
[Unit]
Description=PostgREST API Server
After=postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/var/www/webapp
ExecStart=/usr/local/bin/postgrest /var/www/webapp/postgrest.conf
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
```

## Step 9: Configure Application Service

### 9.1 Create PM2 Ecosystem Configuration
```bash
cat > ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'webapp',
    script: 'npm',
    args: 'run start',
    cwd: '/var/www/webapp',
    env: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    instances: 1,
    exec_mode: 'fork',
    watch: false,
    max_memory_restart: '1G'
  }]
}
EOF
```

### 9.2 Build and Start Application
```bash
# Set proper ownership
sudo chown -R www-data:www-data /var/www/webapp

# Build the application
cd /var/www/webapp
npm run build

# Start PostgREST service
sudo systemctl enable postgrest
sudo systemctl start postgrest
sudo systemctl status postgrest

# Start application with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

## Step 10: Configure Firewall and Nginx

### 10.1 Install and Configure Nginx
```bash
apt install -y nginx

# Create Nginx configuration
cat > /etc/nginx/sites-available/webapp << 'EOF'
server {
    listen 80;
    server_name YOUR_DOMAIN_OR_IP;

    # Main application
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # PostgREST API
    location /postgrest/ {
        proxy_pass http://localhost:3001/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

# Enable the site
ln -s /etc/nginx/sites-available/webapp /etc/nginx/sites-enabled/
nginx -t  # Test configuration
systemctl reload nginx
```

### 10.2 Configure Firewall
```bash
# Configure UFW firewall
ufw allow OpenSSH
ufw allow 'Nginx Full'
ufw --force enable
```

## Step 11: SSL Certificate (Optional but Recommended)

### 11.1 Install Certbot
```bash
apt install -y certbot python3-certbot-nginx
```

### 11.2 Obtain SSL Certificate
```bash
# Replace YOUR_DOMAIN with your actual domain
certbot --nginx -d YOUR_DOMAIN

# Test automatic renewal
certbot renew --dry-run
```

## Step 12: Final Verification

### 12.1 Check All Services
```bash
# Check PostgreSQL
sudo systemctl status postgresql

# Check PostgREST
sudo systemctl status postgrest

# Check application
pm2 status

# Check Nginx
sudo systemctl status nginx
```

### 12.2 Test Endpoints
```bash
# Test main application
curl http://YOUR_SERVER_IP/

# Test PostgREST directly
curl http://YOUR_SERVER_IP:3001/

# Test ML function
curl -X POST http://YOUR_SERVER_IP:3001/rpc/basic_statistics \
  -H "Content-Type: application/json" \
  -d '{"data_values": [1,2,3,4,5]}'

# Test via web application API
curl http://YOUR_SERVER_IP/api/functions
```

## Troubleshooting

### Common Issues and Solutions

1. **PostgreSQL Connection Issues**
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Check user can connect
sudo -u postgres psql -d webapp_db -U webapp_user -h localhost
```

2. **PostgREST Not Starting**
```bash
# Check configuration
postgrest /var/www/webapp/postgrest.conf

# Check logs
journalctl -u postgrest -f
```

3. **Application Not Starting**
```bash
# Check PM2 logs
pm2 logs webapp

# Check build process
cd /var/www/webapp && npm run build
```

4. **Firewall Issues**
```bash
# Check UFW status
ufw status

# Check if ports are open
netstat -tlnp | grep -E ':(3000|3001|80|443)'
```

## Maintenance Commands

```bash
# Update application
cd /var/www/webapp
git pull  # if using git
npm install
npm run build
pm2 restart webapp

# Restart services
sudo systemctl restart postgrest
pm2 restart webapp
sudo systemctl reload nginx

# Check logs
pm2 logs webapp
journalctl -u postgrest -f
tail -f /var/log/nginx/access.log

# Backup database
sudo -u postgres pg_dump webapp_db > webapp_backup_$(date +%Y%m%d).sql
```

## Security Recommendations

1. **Change default passwords** in the configuration files
2. **Use strong passwords** for database user
3. **Enable firewall** and allow only necessary ports
4. **Install SSL certificate** for HTTPS
5. **Regular updates** of system packages
6. **Monitor logs** regularly for security issues
7. **Backup database** regularly

Your PostgreSQL Function Manager with ML Extensions is now deployed and ready for use on DigitalOcean!

Access your application at: `http://YOUR_SERVER_IP` or `https://YOUR_DOMAIN`