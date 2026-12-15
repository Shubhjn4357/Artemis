"use client";

import React, { useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { backendFetch } from "@/lib/backend-url-client";

export const SOCIAL_PROVIDERS = [
  { id: "youtube", label: "YouTube" },
  { id: "instagram-standalone", label: "Instagram" },
] as const;

export type SocialProviderId = (typeof SOCIAL_PROVIDERS)[number]["id"];

interface SocialHubFormsProps {
  connectedIds: string[];
  initialTitle?: string;
  initialVideoUrl?: string;
  onConnected: () => void;
}

export function SocialHubForms({
  connectedIds,
  initialTitle = "",
  initialVideoUrl = "",
  onConnected,
}: SocialHubFormsProps) {
  const [tokenProvider, setTokenProvider] = useState<SocialProviderId>("instagram-standalone");
  const [accessToken, setAccessToken] = useState("");
  const [credProvider, setCredProvider] = useState<SocialProviderId>("instagram-standalone");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [publishTitle, setPublishTitle] = useState(initialTitle);
  const [publishMsg, setPublishMsg] = useState("");
  const [publishVideoUrl, setPublishVideoUrl] = useState(initialVideoUrl);

  const saveOAuthAppCredentials = async () => {
    if (!clientId.trim() || !clientSecret.trim()) {
      toast.error("Enter both App/Client ID and Secret");
      return;
    }
    try {
      const res = await backendFetch("/api/social-hub/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: credProvider,
          client_id: clientId.trim(),
          client_secret: clientSecret.trim(),
        }),
      });
      if (!res.ok) throw new Error("Failed to save OAuth credentials");
      toast.success("Saved OAuth App credentials — you can now click OAuth Connect");
      setClientSecret("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  };

  const connectDirectToken = async () => {
    if (!accessToken.trim()) return;
    try {
      const res = await backendFetch("/api/social-hub/connections/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: tokenProvider, access_token: accessToken.trim() }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || "Failed to validate access token");
      }
      toast.success(`Connected ${tokenProvider === "instagram-standalone" ? "Instagram" : "YouTube"}`);
      setAccessToken("");
      onConnected();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Connection failed");
    }
  };

  const handlePublish = async () => {
    if (!connectedIds.length) {
      toast.error("Connect YouTube or Instagram first.");
      return;
    }
    try {
      const res = await backendFetch("/api/social-hub/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          providers: connectedIds,
          title: publishTitle.trim(),
          message: publishMsg.trim() || publishTitle.trim(),
          video_url: publishVideoUrl.trim(),
        }),
      });
      if (!res.ok) throw new Error("Publish request failed");
      const data = (await res.json()) as {
        results?: Array<{ provider?: string; ok?: boolean; error?: string }>;
      };
      const results = data.results ?? [];
      const successes = results.filter((r) => r.ok);
      const failures = results.filter((r) => !r.ok);
      if (successes.length > 0) {
        toast.success(`Published to ${successes.map((r) => r.provider).join(", ")}`);
      }
      if (failures.length > 0) {
        toast.error(failures.map((f) => `${f.provider}: ${f.error || "Failed"}`).join(" · "));
      } else if (results.length === 0) {
        toast.error("No connected platforms selected for publish");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Publish error");
    }
  };

  return (
    <>
      <div className="space-y-2 rounded-2xl border border-white/10 bg-[#121216] p-4">
        <div className="flex items-center gap-2 text-xs font-medium text-[#ffdb86]">
          <KeyRound className="h-3.5 w-3.5" /> Direct Access Token Connect
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={tokenProvider}
            onChange={(e) =>
              setTokenProvider(e.target.value === "youtube" ? "youtube" : "instagram-standalone")
            }
            className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
          >
            <option value="instagram-standalone">Instagram</option>
            <option value="youtube">YouTube</option>
          </select>
          <input
            type="password"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
            placeholder="Paste Instagram / YouTube access token…"
            className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
          />
          <button
            type="button"
            onClick={() => void connectDirectToken()}
            className="rounded-full bg-[#faf8f2] px-4 py-2 text-xs font-semibold text-[#17171a] hover:bg-[#ffdb86]"
          >
            Save Token
          </button>
        </div>
      </div>

      <details className="rounded-2xl border border-white/10 bg-[#121216] p-4">
        <summary className="cursor-pointer text-xs font-medium text-[#dfdfe2] hover:text-[#ffdb86]">
          Configure OAuth App ID &amp; Secret (Meta / Google)
        </summary>
        <div className="mt-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            <select
              value={credProvider}
              onChange={(e) =>
                setCredProvider(e.target.value === "youtube" ? "youtube" : "instagram-standalone")
              }
              className="rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
            >
              <option value="instagram-standalone">Instagram (App ID / Secret)</option>
              <option value="youtube">YouTube (Google Client ID / Secret)</option>
            </select>
            <input
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="App / Client ID"
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
            />
            <input
              type="password"
              value={clientSecret}
              onChange={(e) => setClientSecret(e.target.value)}
              placeholder="App / Client Secret"
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={() => void saveOAuthAppCredentials()}
              className="rounded-full bg-[#ffdb86] px-4 py-2 text-xs font-semibold text-[#1a1712]"
            >
              Save Credentials
            </button>
          </div>
          <p className="text-[11px] text-[#9d9da6]">
            Callback URL to whitelist in Meta / Google Developer Console:{" "}
            <code className="text-[#ffdb86]">{`/api/social-hub/oauth/${credProvider}/callback`}</code>
          </p>
        </div>
      </details>

      <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#121216] p-4">
        <div className="text-xs font-medium uppercase tracking-wider text-[#9d9da6]">Quick Cross-Post</div>
        <input
          type="text"
          value={publishTitle}
          onChange={(e) => setPublishTitle(e.target.value)}
          placeholder="Video title"
          className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
        />
        <input
          type="text"
          value={publishVideoUrl}
          onChange={(e) => setPublishVideoUrl(e.target.value)}
          placeholder="Public HTTPS Video URL (auto-filled when publishing from My Videos)"
          className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white"
        />
        <textarea
          rows={2}
          value={publishMsg}
          onChange={(e) => setPublishMsg(e.target.value)}
          placeholder="Caption / hashtags…"
          className="w-full rounded-xl border border-white/15 bg-black/40 p-3 text-xs text-white"
        />
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handlePublish()}
            className="rounded-full bg-[#ffdb86] px-5 py-2 text-xs font-semibold text-[#1a1712] hover:bg-[#ffe5ac]"
          >
            Publish Now
          </button>
        </div>
      </div>
    </>
  );
}
