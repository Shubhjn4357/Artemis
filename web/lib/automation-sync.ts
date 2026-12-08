import { listConnectedSocialAccounts } from "@/lib/db/repositories/social";
import { getProviderCredentials } from "@/lib/social-hub";

/**
 * Syncs connected frontend D1 OAuth tokens and optional Worker keys to the Python backend
 * so users only log in once on the frontend without duplicating OAuth secrets on Hugging Face.
 */
export async function syncFrontendTokensToBackend(backendUrl: string): Promise<void> {
  try {
    const accounts = await listConnectedSocialAccounts();
    const ytCreds = await getProviderCredentials("youtube");
    const connections = accounts
      .filter((a) => Boolean(a.accessToken))
      .map((a) => {
        let apiBase = "";
        if (a.scopesJson) {
          try {
            const parsed = JSON.parse(a.scopesJson) as Record<string, unknown>;
            if (typeof parsed.api_base === "string") apiBase = parsed.api_base;
          } catch {
            // ignore malformed metadata
          }
        }
        return {
          platform: a.platform,
          username: a.username,
          account_id: a.accountId || "",
          access_token: a.accessToken || "",
          refresh_token: a.refreshToken || "",
          api_base: apiBase,
        };
      });

    await fetch(`${backendUrl}/api/automation/sync-tokens`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        connections,
        google_client_id: ytCreds.clientId || "",
        google_client_secret: ytCreds.clientSecret || "",
        youtube_api_key: (process.env.YOUTUBE_API_KEY || process.env.GOOGLE_API_KEY || "").trim(),
        pixabay_api_key: (process.env.PIXABAY_API_KEY || "").trim(),
      }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Non-blocking sync
  }
}
