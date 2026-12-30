const headers = {
  apikey: SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
  'Content-Type': 'application/json',
};

function check(response, what) {
  if (response.status >= 300) {
    throw new Error(`${what} failed with status ${response.status}: ${response.body}`);
  }
  return response;
}

const created = [
  ['food_entries', 'meal_name=like.E2E*'],
  ['water_entries', 'entry_name=like.E2E*'],
  ['bowel_entries', 'notes=like.E2E*'],
  ['health_reports', 'ai_report_text=like.E2E*'],
];

const photoPaths = [];
['food_entries', 'bowel_entries'].forEach((table) => {
  const filter = created.filter((c) => c[0] === table)[0][1];
  const rows = json(
    check(
      http.get(`${SUPABASE_URL}/rest/v1/${table}?${encodeURI(filter)}&select=photo_storage_path`, {
        headers,
      }),
      `Listing ${table} photos`,
    ).body,
  );
  rows.forEach((row) => {
    if (row.photo_storage_path) photoPaths.push(row.photo_storage_path);
  });
});

if (photoPaths.length > 0) {
  check(
    http.request(`${SUPABASE_URL}/storage/v1/object/user-photos`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ prefixes: photoPaths }),
    }),
    'Deleting photos',
  );
}

created.forEach(([table, filter]) => {
  check(
    http.delete(`${SUPABASE_URL}/rest/v1/${table}?${encodeURI(filter)}`, { headers }),
    `Cleanup of ${table}`,
  );
});
