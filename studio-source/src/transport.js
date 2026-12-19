export async function request(url, options = {}) {
  const method = options.method === 'POST' ? 'POST' : 'GET';
  try {
    return await fetch('/__mock' + url, {
      method,
      ...(method === 'POST'
        ? { headers: { 'Content-Type': 'application/json' }, body: options.body || '{}' }
        : {}),
    });
  } catch {
    return Response.json(
      { error: 'The studio could not reach its backend. Please try again.' },
      { status: 503 }
    );
  }
}
