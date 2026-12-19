import { api } from '@appdeploy/client';

export async function request(url, options = {}) {
  try {
    const result =
      options.method === 'POST'
        ? await api.post(url, JSON.parse(options.body || '{}'))
        : await api.get(url);
    return Response.json(result.data);
  } catch (error) {
    const status = error.response?.status || 503;
    const data = error.response?.data;
    return Response.json(
      data && typeof data === 'object'
        ? data
        : {
            error: 'The studio could not reach its backend. Please try again.',
          },
      { status: status >= 400 && status <= 599 ? status : 503 }
    );
  }
}

