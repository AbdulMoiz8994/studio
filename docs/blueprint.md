# **App Name**: Life Insurance Lead Engine (L.I.L.E.)

## Core Features:

- Keyword Generation: Generate location-intent keywords for life insurance using Gemini. Refreshes daily.
- Lead Harvesting: Collect publicly available leads from online sources using web searches and Gemini to extract lead information and write it to a Google Sheet.
- Lead Scoring: Analyze lead context to assign an intent score (Hot, Warm, Cold) using Gemini.
- Personalized Email Sequence: Craft and send personalized emails to new leads using Gemini (Show Me You Know Me personalization style + Alex Hormozi direct-response tone) for copywriting and Gmail for sending.
- Engagement Tracking: Log email sends, opens, and replies in Google Sheets. Update lead status and create Google Calendar events for engaged leads.
- Daily Reporting: Write a daily summary of key metrics (leads collected, intent scores, emails sent, etc.) using Gemini and store it in a Google Sheet.

## Style Guidelines:

- Data presented in a clear, tabular format within Google Sheets.
- Use standard Google Sheets fonts (e.g., Arial or Calibri) for readability.
- Use conditional formatting in Google Sheets to highlight lead scores (e.g., green for Hot, yellow for Warm, red for Cold).