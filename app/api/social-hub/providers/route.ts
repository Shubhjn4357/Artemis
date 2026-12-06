import { NextResponse } from "next/server";
import { PROVIDER_SPECS, getProviderCredentials, getSocialConnections } from "@/lib/social-hub";

export const dynamic = "force-dynamic";

export async function GET() {
  const conns = await getSocialConnections();
  const providers = await Promise.all(
    Object.values(PROVIDER_SPECS).map(async (spec) => {
      const { clientId, clientSecret } = await getProviderCredentials(spec.id);
      const conn = conns[spec.id];
      return {
        id: spec.id,
        name: spec.name,
        scopes: spec.scopes,
        max_length: spec.maxLength,
        env_id: spec.envId,
        env_secret: spec.envSecret,
        configured: Boolean(clientId && clientSecret),
        connected: Boolean(conn),
        account: conn
          ? {
              id: conn.accountId || spec.id,
              username: conn.username,
              name: conn.username,
              picture: conn.avatarUrl || "",
            }
          : null,
      };
    })
  );
  return NextResponse.json({ providers });
}
