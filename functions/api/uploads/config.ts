export const onRequestGet = async (): Promise<Response> => {
  const maxUploadMb = 10;
  return new Response(
    JSON.stringify({
      maxUploadMb,
      maxUploadBytes: maxUploadMb * 1024 * 1024,
      acceptedExtensions: ['.pdf', '.docx', '.doc'],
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
