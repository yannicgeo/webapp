# PostgreSQL Function Manager

## Project Overview
- **Name**: PostgreSQL Function Manager
- **Goal**: Single-user application for creating, managing, and executing PostgreSQL functions with PostgREST integration
- **Features**: 
  - Web-based GUI for function management
  - Real-time PostgREST integration
  - Machine learning functions (linear regression, k-means clustering, correlation analysis)
  - Function execution with parameter input
  - Modern responsive interface with TailwindCSS

## URLs
- **Production**: https://postgres-function-manager.pages.dev
- **GitHub**: https://github.com/yannicgeo/postgres-function-manager.git

## Data Architecture
- **Data Models**: PostgreSQL functions, execution parameters, results
- **Storage Services**: PostgreSQL 17 database with PostgREST 12.2.3 API layer
- **Data Flow**: Web Interface → Hono Backend → PostgREST → PostgreSQL Functions

## User Guide
1. **Connection**: The application automatically checks PostgREST connection status
2. **View Functions**: Browse existing PostgreSQL functions in the Functions tab
3. **Create Functions**: Write PL/pgSQL functions using the Create Function tab
4. **Execute Functions**: Run functions with parameters in the Execute tab
5. **Machine Learning**: Pre-installed ML functions include:
   - `linear_regression(x_values, y_values)` - Linear regression analysis
   - `correlation_analysis(x_values, y_values)` - Statistical correlation
   - `k_means_clustering(data_values, k)` - K-means clustering
   - `statistical_summary(data_values)` - Descriptive statistics

## Currently Completed Features
- ✅ Hono web framework setup with TypeScript
- ✅ Modern responsive web interface
- ✅ Function listing and management UI
- ✅ Function creation form with SQL editor
- ✅ Function execution interface with parameter input
- ✅ PostgREST connection testing
- ✅ Complete PostgreSQL ML function library
- ✅ DigitalOcean deployment script with automated setup
- ✅ Nginx configuration with proxy setup
- ✅ PM2 process management configuration

## Functional Entry URIs
- **GET /**: Main web interface
- **GET /api/functions**: List all PostgreSQL functions
- **POST /api/functions**: Create new PostgreSQL function
  - Parameters: `name` (string), `sql` (string)
- **GET /api/test-connection**: Test PostgREST connection status
- **POST /api/execute**: Execute PostgreSQL function
  - Parameters: `functionName` (string), `params` (object)
- **GET /static/***: Static assets (CSS, JavaScript, images)

## Features Not Yet Implemented
- ❌ Real PostgREST API integration (currently using mock data)
- ❌ Function deletion functionality
- ❌ Function editing/updating
- ❌ Result export (CSV, JSON)
- ❌ Function versioning and history
- ❌ Advanced parameter validation
- ❌ Function documentation system
- ❌ User authentication (currently single-user)

## Recommended Next Steps
1. **Complete PostgREST Integration**: Replace mock API calls with real PostgREST endpoints
2. **Deploy to DigitalOcean**: Use the provided deployment script for server setup
3. **Add Function CRUD Operations**: Implement update and delete functionality
4. **Enhance Error Handling**: Better error messages and validation
5. **Add Export Features**: CSV/JSON export for function results
6. **Implement Function Documentation**: Built-in help system for functions

## Deployment Options

### Option 1: Cloudflare Pages (Edge Deployment)
- **Platform**: Cloudflare Pages with Hono
- **Status**: ✅ Ready for deployment
- **Tech Stack**: Hono + TypeScript + TailwindCSS
- **Best For**: Global edge deployment, serverless architecture

### Option 2: DigitalOcean Server (Full Stack)
- **Platform**: Ubuntu 22.04 LTS with complete PostgreSQL setup
- **Status**: ✅ Deployment script provided
- **Tech Stack**: PostgreSQL 17 + PostgREST 12.2.3 + Node.js + Nginx + PM2
- **Best For**: Full database control, custom ML functions, enterprise deployment

## Technical Architecture
- **Frontend**: HTML + TailwindCSS + Vanilla JavaScript
- **Backend**: Hono framework (TypeScript)
- **Database**: PostgreSQL 17 with custom PL/pgSQL ML functions
- **API Layer**: PostgREST for automatic REST endpoints
- **Deployment**: Cloudflare Pages or DigitalOcean VPS
- **Process Management**: PM2 for Node.js applications

## Development Setup
```bash
# Install dependencies
npm install

# Development (Cloudflare Pages)
npm run build
npm run dev:sandbox

# Development (with PostgREST)
# 1. Setup PostgreSQL and PostgREST locally
# 2. Update API endpoints in src/index.tsx
# 3. Build and run
npm run build
pm2 start ecosystem.config.cjs
```

## Production Deployment
See `deploy-digitalocean.sh` for complete automated server setup, or deploy to Cloudflare Pages for edge deployment.

**Last Updated**: 2025-01-26