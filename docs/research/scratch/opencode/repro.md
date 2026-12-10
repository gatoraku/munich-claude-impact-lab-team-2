# Repro commands (run 2026-12-10, all live)

# --- URL -> text ---
curl -sL -A "Mozilla/5.0" -o /tmp/x.html -w "status=%{http_code} time=%{time_total}s size=%{size_download}B\n" "https://www.quantum-systems.com/"
curl -s -o /tmp/jina.txt -w "status=%{http_code} time=%{time_total}s size=%{size_download}B\n" "https://r.jina.ai/https://www.quantum-systems.com"

# --- Foerderdatenbank (bot-walled) ---
curl -sL -o /tmp/fdb.html -w "status=%{http_code} final=%{url_effective}\n" "https://www.foerderdatenbank.de/SiteGlobals/FDB/Webs/FDB/DE/Startseite/Startseite.html"
# -> 302 -> https://validate.perfdrive.com/ (Radware bot-manager)

# --- EU Funding & Tenders SEDIA search API ---
curl -s -X POST "https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=artificial%20intelligence&pageSize=5&language=en"
# filter to grant topics (type=1) open (status=31094502):
curl -s -X POST "https://api.tech.ec.europa.eu/search-api/prod/rest/search?apiKey=SEDIA&text=climate&pageSize=5&language=en" \
  -F 'query={"bool":{"must":[{"terms":{"type":["1"]}},{"terms":{"status":["31094502"]}}]}};type=application/json'

# --- TED API v3 ---
curl -s -X POST "https://api.ted.europa.eu/v3/notices/search" \
  -H "Content-Type: application/json" \
  -d '{"query":"FT~\"artificial intelligence\"","limit":3,"fields":["publication-number","notice-title","organisation-country-buyer","publication-date","deadline-receipt-tender-date-lot","notice-type"]}'
