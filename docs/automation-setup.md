# Life Insurance Lead Automation Setup Guide

This guide will help you set up the automated lead generation system for Central Florida life insurance prospects.

## Prerequisites

- Google API Key (for Custom Search API)
- Gemini API Key (already configured in Genkit)
- Firebase project with Firestore enabled
- n8n instance for automation scheduling

## Step 1: Google Cloud Setup

### 1.1 Enable Required APIs

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select your project or create a new one
3. Enable the following APIs:
   - **Custom Search API**
   - **Firebase API** (if not already enabled)

### 1.2 Create Custom Search Engine

1. Go to [Google Custom Search Engine](https://cse.google.com/)
2. Click "Add" to create a new search engine
3. Configure:
   - **Sites to search**: Leave empty to search the entire web
   - **Language**: English
   - **Name**: "Life Insurance Lead Search"
4. Click "Create"
5. Copy the **Search Engine ID** (you'll need this for `GOOGLE_SEARCH_ENGINE_ID`)

### 1.3 Get API Key

1. Go to [Google Cloud Console > Credentials](https://console.cloud.google.com/apis/credentials)
2. Click "Create Credentials" > "API Key"
3. Copy the API key (you'll need this for `GOOGLE_API_KEY`)
4. (Optional) Restrict the API key to only Custom Search API for security

## Step 2: Environment Configuration

### 2.1 Create Environment File

Create a `.env.local` file in your project root:

```bash
# Google API Configuration
# Custom Search API Key (for lead harvesting)
GOOGLE_API_KEY=your_google_api_key_for_custom_search_here
GOOGLE_SEARCH_ENGINE_ID=your_custom_search_engine_id_here

# Gemini API Key (for AI flows - keyword generation, lead scoring, email generation)
# Use a different key from a project where Generative Language API is enabled
GEMINI_API_KEY=your_gemini_api_key_here

# Note: You can use separate API keys for Custom Search and Gemini
# This allows you to use different Google Cloud projects for each service
# No Google Sheets service account needed - using Firestore instead
```

### 2.2 Install Dependencies

```bash
npm install googleapis
```

## Step 3: n8n Workflow Configuration

### 3.1 Create Automation Workflow

Create a new n8n workflow with the following nodes:

#### Node 1: Schedule Trigger
- **Type**: Schedule Trigger
- **Interval**: Every 2 hours
- **Cron Expression**: `0 */2 * * *`

#### Node 2: Lead Harvesting
- **Type**: HTTP Request
- **Method**: POST
- **URL**: `https://your-domain.com/api/lead-automation/harvest`
- **Body**: `{"action": "harvest"}`

#### Node 3: Lead Scoring
- **Type**: HTTP Request
- **Method**: POST
- **URL**: `https://your-domain.com/api/lead-automation/score`

#### Node 4: Email Preparation
- **Type**: HTTP Request
- **Method**: POST
- **URL**: `https://your-domain.com/api/lead-automation/prepare-emails`

#### Node 5: Email Sending Schedule
- **Type**: Schedule Trigger
- **Times**: 9:00 AM, 2:00 PM, 7:00 PM daily

#### Node 6: Get Email Queue
- **Type**: HTTP Request
- **Method**: GET
- **URL**: `https://your-domain.com/api/lead-automation/email-queue?intent=Hot&limit=10`
- **Condition**: Only for 9 AM (Hot leads)

#### Node 7: Send Emails via Gmail
- **Type**: Gmail
- **Action**: Send Email
- **Configure Gmail OAuth credentials**

#### Node 8: Confirm Email Sent
- **Type**: HTTP Request
- **Method**: POST
- **URL**: `https://your-domain.com/api/lead-automation/email-sent`
- **Body**: 
```json
{
  "sequenceId": "{{$json.sequenceId}}",
  "emailType": "introduction",
  "sentAt": "{{$now}}"
}
```

### 3.2 Gmail OAuth Setup

1. In n8n, go to Credentials > Gmail OAuth2 API
2. Configure OAuth credentials:
   - **Client ID**: Your Gmail OAuth client ID
   - **Client Secret**: Your Gmail OAuth client secret
   - **Scope**: `https://www.googleapis.com/auth/gmail.send`

## Step 4: Testing

### 4.1 Test API Endpoints

Test each endpoint manually before setting up automation:

```bash
# Test harvest
curl -X POST https://your-domain.com/api/lead-automation/harvest \
  -H "Content-Type: application/json" \
  -d '{"action": "harvest"}'

# Test scoring
curl -X POST https://your-domain.com/api/lead-automation/score

# Test email preparation
curl -X POST https://your-domain.com/api/lead-automation/prepare-emails

# Test email queue
curl -X GET "https://your-domain.com/api/lead-automation/email-queue?intent=Hot&limit=5"
```

### 4.2 Test Manual Actions

Use the dashboard to test manual actions:
- Trigger lead harvest
- Score all leads
- Generate emails for specific leads

## Step 5: Monitoring & Optimization

### 5.1 Rate Limits

- **Google Custom Search**: 100 queries/day (free tier)
- **Gemini API**: Monitor token usage
- **Gmail**: 100 emails/day (free tier)

### 5.2 Firestore Collections

Monitor these collections:
- `insuranceLeads` - Harvested leads
- `emailSequences` - Generated email sequences

### 5.3 Dashboard Metrics

Track these metrics:
- Leads harvested per day
- Lead scoring distribution (Hot/Warm/Cold)
- Email sequences generated
- Email delivery rates

## Troubleshooting

### Common Issues

1. **"Missing Google API credentials"**
   - Check `.env.local` file exists
   - Verify API keys are correct
   - Ensure Custom Search API is enabled

2. **"Firestore not initialized"**
   - Check Firebase configuration
   - Verify Firestore is enabled in Firebase console

3. **Rate limit errors**
   - Check API usage in Google Cloud Console
   - Implement delays between requests
   - Consider upgrading to paid tiers

4. **Email sending failures**
   - Verify Gmail OAuth credentials in n8n
   - Check Gmail API quotas
   - Ensure proper email formatting

### Support

For issues with:
- **Google APIs**: Check [Google Cloud Console](https://console.cloud.google.com/)
- **n8n**: Check [n8n Documentation](https://docs.n8n.io/)
- **Firebase**: Check [Firebase Console](https://console.firebase.google.com/)

## Security Considerations

1. **API Key Security**
   - Never commit API keys to version control
   - Use environment variables
   - Restrict API keys to specific services

2. **Data Privacy**
   - Only harvest publicly available information
   - Comply with GDPR/CCPA regulations
   - Implement data retention policies

3. **Email Compliance**
   - Follow CAN-SPAM Act guidelines
   - Include unsubscribe links
   - Honor opt-out requests immediately
