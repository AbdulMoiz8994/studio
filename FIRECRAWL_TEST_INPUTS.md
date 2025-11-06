# Firecrawl Test Inputs

## Test URLs (for Test URL Scraping tab)

### Insurance Forums (High Success Rate)
1. `https://www.insuredforum.com/forums/insurance-forum.1/`
2. `https://www.insurance-forums.com/`
3. `https://www.myfico.com/forum/insurance/`
4. `https://www.creditboards.com/forums/index.php?/topic/insurance/`
5. `https://www.city-data.com/forum/insurance/`

### Forum Posts (May Have Contact Info)
6. `https://www.myfico.com/forum/fico-credit-services/life-insurance-questions/`
7. `https://www.bogleheads.org/forum/viewtopic.php?t=insurance`
8. `https://www.topix.com/forum/insurance`

### Reddit Posts (May Require Auth - Test Anyway)
9. `https://www.reddit.com/r/Insurance/comments/life-insurance-help/`
10. `https://www.reddit.com/r/personalfinance/comments/life-insurance-advice/`

---

## Test Keywords (for Full Harvest tab)

### High-Intent Keywords (People Actively Looking)
```
need life insurance quote Kissimmee
looking for life insurance Orlando
want to buy life insurance Davenport
life insurance rates Winter Haven
affordable life insurance Lakeland
life insurance coverage Central Florida
term life insurance quote Kissimmee
whole life insurance Orlando
```

### Location-Specific Keywords
```
life insurance agent Kissimmee email
life insurance broker Orlando contact
insurance agent Davenport phone
life insurance quote Kissimmee Florida
insurance agent Winter Haven email
life insurance help Lakeland
insurance advisor Orlando contact
```

### Question-Based Keywords (People Asking for Help)
```
how much does life insurance cost Kissimmee
best life insurance company Orlando
need help choosing life insurance Davenport
life insurance recommendations Winter Haven
compare life insurance rates Lakeland
what life insurance should I get Kissimmee
```

### Consumer Intent Keywords
```
looking for life insurance agent Orlando
need life insurance quote Central Florida
want to purchase life insurance Kissimmee
shopping for life insurance Orlando
life insurance comparison Davenport
best term life insurance Kissimmee
```

---

## Comprehensive Test Set (Copy-Paste Ready)

### Keywords Array (Copy this entire block):
```
need life insurance quote Kissimmee
looking for life insurance Orlando
want to buy life insurance Davenport
life insurance rates Winter Haven
affordable life insurance Lakeland
life insurance agent Kissimmee contact
life insurance broker Orlando email
how much does life insurance cost Central Florida
best life insurance company Orlando
need help choosing life insurance Kissimmee
compare life insurance rates Orlando
what life insurance should I get Davenport
life insurance recommendations Winter Haven
shopping for life insurance Lakeland
term life insurance quote Kissimmee
```

---

## Testing Strategy

### Phase 1: Single URL Testing
- Test each URL individually in "Test URL Scraping" tab
- Verify extraction works: emails, names, phones
- Note which forums are accessible

### Phase 2: Keyword Testing (Small Batch)
Start with 2-3 keywords:
```
need life insurance quote Kissimmee
looking for life insurance Orlando
```

### Phase 3: Full Harvest (Medium Batch)
Use 5-7 keywords with maxUrlsPerKeyword: 5

### Phase 4: Production Harvest (Full Batch)
Use all keywords with maxUrlsPerKeyword: 10

---

## Expected Results

### Good Test URLs Should Return:
- ✅ At least 1 email address
- ✅ Name (if available)
- ✅ Phone number (if available)
- ✅ City/location
- ✅ Page metadata (title, description)

### Good Keywords Should Find:
- ✅ At least 5-10 URLs per keyword
- ✅ At least 1-3 leads extracted per keyword
- ✅ Mix of forums: insuredforum.com, insurance-forums.com, etc.

---

## Troubleshooting

### If "No URLs found":
- Check Google API quota (might be exhausted)
- Try simpler keywords (remove location)
- Check Google Custom Search Engine configuration

### If "Scraping Failed":
- URL might require authentication
- Try different forum URL
- Check Firecrawl API key validity

### If "Permission Denied":
- Expected - leads will still be extracted and shown
- Deploy Firestore rules later to enable saving
- Focus on extraction quality for now


