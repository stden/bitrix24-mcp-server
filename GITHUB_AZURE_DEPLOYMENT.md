# GitHub Actions Azure Deployment Guide

This guide will help you set up continuous deployment from GitHub to Azure App Service for your Bitrix24 MCP Server.

## Prerequisites

1. **Azure Account** with an active subscription
2. **GitHub Repository** (already set up)
3. **Azure CLI** installed locally (optional, for manual setup)

## Step 1: Create Azure App Service

### Option A: Using Azure Portal (Recommended)

1. Go to [Azure Portal](https://portal.azure.com)
2. Click "Create a resource" → "Web App"
3. Fill in the details:
   - **Subscription**: Your Azure subscription
   - **Resource Group**: Create new or use existing (e.g., `bitrix24-rg`)
   - **Name**: `bitrix24-mcp-server` (must be globally unique)
   - **Publish**: Code
   - **Runtime stack**: Node 24 LTS
   - **Operating System**: Linux
   - **Region**: Choose closest to your users
   - **Pricing Plan**: B1 Basic (or higher for production)

4. Click "Review + create" → "Create"

### Option B: Using Azure CLI

```bash
# Login to Azure
az login

# Create resource group
az group create --name bitrix24-rg --location "East US"

# Create App Service plan
az appservice plan create --name bitrix24-plan --resource-group bitrix24-rg --sku B1 --is-linux

# Create web app
az webapp create --resource-group bitrix24-rg --plan bitrix24-plan --name bitrix24-mcp-server --runtime "NODE:24-lts"
```

## Step 2: Get Azure Publish Profile

1. In Azure Portal, go to your App Service
2. Click "Get publish profile" in the overview section
3. Download the `.publishsettings` file
4. Open the file and copy its entire contents

## Step 3: Configure GitHub Secrets

1. Go to your GitHub repository
2. Click "Settings" → "Secrets and variables" → "Actions"
3. Click "New repository secret"
4. Add the following secret:
   - **Name**: `AZURE_WEBAPP_PUBLISH_PROFILE`
   - **Value**: Paste the entire contents of the publish profile file

## Step 4: Configure runtime and access in Azure

In the App Service, open **Settings → Environment variables → App settings**. Set `BITRIX24_WEBHOOK_URL` to the webhook for this service and `NODE_ENV` to `production`, then apply the changes. The webhook grants the server its Bitrix24 permissions. Its value belongs in Azure. The GitHub workflow uses the publish profile to deploy files and leaves App Settings under the app owner's control. [Azure App Service settings](https://learn.microsoft.com/en-us/azure/app-service/configure-common)

Before enabling CRM access, configure App Service Authentication to require authentication for incoming requests, or restrict network access to authorized clients. The HTTP handler at `POST /mcp` relies on this upstream protection. The deployment runner needs access to `GET /health`. The workflow sends no authentication headers. When using App Service Authentication, exclude the exact `/health` path from its authorization policy so the runner can verify deployment. For network-restricted apps, use a runner with access to the site. [App Service authentication](https://learn.microsoft.com/en-us/azure/app-service/overview-authentication-authorization)

## Step 5: Deploy

Pull requests build the TypeScript application, run its tests against a local fixture, and start the assembled package for an HTTP check. A push to `main` also deploys that package. To deploy manually, open **Actions → Deploy to Azure App Service → Run workflow** and select `main`.

## Step 6: Verify deployment

After deployment, the workflow requests `GET /health` at the URL returned by App Service. It requires a healthy JSON response with `deploymentRevision` equal to the deployed Git commit, retrying during startup. The server returns HTTP 503 when its webhook setting is missing. This check reaches the HTTP server and performs no CRM operations.

## Troubleshooting

### Common Issues

1. **Build Fails**
   - Check that all dependencies are in `package.json`
   - Ensure TypeScript compiles without errors locally

2. **Deployment is skipped**
   - The run shows the warning "Not deployed" when the `AZURE_WEBAPP_PUBLISH_PROFILE` secret is missing. Add it as described in Step 3 and run the workflow again

3. **Deployment Fails**
   - Verify the publish profile secret is correct
   - Check that the app name matches in the workflow file

4. **App Doesn't Start**
   - Check Azure logs: App Service → Monitoring → Log stream
   - Verify environment variables are set correctly

### Viewing Logs

```bash
# Using Azure CLI
az webapp log tail --name bitrix24-mcp-server --resource-group bitrix24-rg

# Or in Azure Portal
# Go to App Service → Monitoring → Log stream
```

### Updating the App Name

If you need to change the Azure app name:
1. Update `AZURE_WEBAPP_NAME` in `.github/workflows/azure-deploy.yml`
2. Create a new Azure App Service with the new name
3. Update the publish profile secret in GitHub

## Security Notes

- Keep the publish profile in the GitHub Actions secret and rotate it according to your App Service policy.
- Keep the Bitrix24 webhook in App Service settings and rotate it in Bitrix24 when needed.

## Next Steps

- Set up staging environment for testing
- Configure custom domain if needed
- Set up monitoring and alerts
- Consider using Azure Application Insights for detailed monitoring
