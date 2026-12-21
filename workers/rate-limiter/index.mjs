export default {
  async fetch(request, env) {
    if (request.method !== 'POST') {
      return new Response(null, { status: 405 });
    }

    try {
      const key = await request.text();

      if (!/^[a-f0-9]{64}$/.test(key)) {
        return new Response(null, { status: 400 });
      }

      const { success } = await env.CONTACT_LIMIT.limit({ key });

      return new Response(null, {
        status: success ? 204 : 429,
        headers: {
          'Cache-Control': 'no-store'
        }
      });
    } catch {
      return new Response(null, { status: 503 });
    }
  }
};
