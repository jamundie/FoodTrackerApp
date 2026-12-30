const response = http.post(`${SUPABASE_URL}/storage/v1/object/list/user-photos`, {
  headers: {
    apikey: SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ prefix: USER_ID, search: ENTRY_ID }),
});

if (response.status !== 200) {
  throw new Error(`Storage list failed with status ${response.status}: ${response.body}`);
}

const objects = json(response.body);
output.storageCount = objects.length;
output.storageUpdatedAt = objects.length > 0 ? objects[0].updated_at : null;
