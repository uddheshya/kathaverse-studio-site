export async function request(url, options = {}) {
  const method = options.method === 'POST' ? 'POST' : 'GET';
  try {
    return await fetch('/__mock' + url, {
      method,
      ...(options.signal ? { signal: options.signal } : {}),
      ...(method === 'POST'
        ? { headers: { 'Content-Type': 'application/json' }, body: options.body || '{}' }
        : {}),
    });
  } catch {
    const timedOut = Boolean(options.signal?.aborted);
    return Response.json(
      { error: timedOut
        ? 'The request took too long. Your draft is saved; please try again.'
        : 'The studio could not reach its backend. Please try again.' },
      { status: timedOut ? 504 : 503 }
    );
  }
}
