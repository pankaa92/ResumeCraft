interface HealthEnv {
  GEMINI_API_KEY?: string;
}

interface HealthContext {
  env: HealthEnv;
}

export const onRequestGet = async (context: HealthContext): Promise<Response> => {
  const aiConfigured = Boolean(context.env.GEMINI_API_KEY && context.env.GEMINI_API_KEY.trim().length > 0);
  return new Response(
    JSON.stringify({
      ok: true,
      aiConfigured,
      runtime: 'cloudflare-pages',
    }),
    {
      status: 200,
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
      },
    }
  );
};
