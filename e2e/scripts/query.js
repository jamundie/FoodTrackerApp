const response = http.get(`${SUPABASE_URL}/rest/v1/${TABLE}?${encodeURI(QUERY)}`, {
  headers: { apikey: SERVICE_ROLE_KEY, Authorization: `Bearer ${SERVICE_ROLE_KEY}` },
});

if (response.status !== 200) {
  throw new Error(`Query on ${TABLE} failed with status ${response.status}: ${response.body}`);
}

const rows = json(response.body);
output.count = rows.length;
output.first = rows.length > 0 ? rows[0] : null;
