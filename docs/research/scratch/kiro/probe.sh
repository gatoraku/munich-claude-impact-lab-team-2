#!/bin/zsh
# Probe common paths on a few public Munich company sites. HEAD-like GET, 1 req/s, identifies itself.
UA="ImpactLabResearchProbe/0.1 (hackathon research; contact via repo)"
for host in www.personio.de www.celonis.com www.isar-aerospace.com; do
  for p in /robots.txt /impressum /imprint /legal /careers /karriere /sitemap.xml /llms.txt /ai.txt /.well-known/tdmrep.json; do
    code=$(curl -s -o /dev/null -L -m 10 -A "$UA" -w "%{http_code} %{url_effective}" "https://$host$p")
    echo "$host$p -> $code"; sleep 1
  done
done
