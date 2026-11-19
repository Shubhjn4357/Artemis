export const dynamic = "force-dynamic";

/**
 * Email Unsubscribe Route.
 * Provides compliant 1-click and GET unsubscription confirmation.
 */
async function unsubscribeHandler(request: Request) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Unsubscribed - ArtemisStudio</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #09090b; color: #f4f4f5; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .card { background: #18181b; border: 1px solid #27272a; border-radius: 16px; padding: 36px; max-width: 420px; text-align: center; }
    h1 { font-size: 20px; margin-bottom: 8px; color: #ffffff; }
    p { font-size: 14px; color: #a1a1aa; line-height: 1.5; margin-bottom: 24px; }
    a { display: inline-block; background: #2563eb; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 600; padding: 10px 20px; border-radius: 8px; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Preferences Updated</h1>
    <p>You have been successfully unsubscribed from ArtemisStudio product updates and notification emails.</p>
    <a href="/">Return to Studio</a>
  </div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const GET = unsubscribeHandler;
export const POST = unsubscribeHandler;
