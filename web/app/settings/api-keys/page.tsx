"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowUpRight, Copy, Check, Trash2, Plus, KeyRound } from "lucide-react";

import {
  InteractiveReply,
  PageSkeleton,
  StudioPageHeader,
  StudioSurface,
} from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useAsyncAction } from "@/hooks/use-async-action";
import { authClient, useSession } from "@/lib/auth-client";
import { getBackendRequestHeaders } from "@/lib/backend-url-client";
import { useCopyText } from "@/lib/copy-text";
import { GITHUB_URL } from "@/lib/site";
import { KeyClientSetup } from "@/components/mcp-setup";
import { AssistantConnect } from "@/components/assistant-connect";

const DOCS = [
  { labelKey: "docsMcp", href: `${GITHUB_URL}/blob/main/mcp/README.md` },
  { labelKey: "docsRest", href: `${GITHUB_URL}/blob/main/docs/api-reference.md#authenticating-with-api-keys` },
] as const;

interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  created_at: string | null;
  last_used_at: string | null;
  revoked: boolean;
}

interface CoderBridgeStatus {
  base_url: string;
  model: string | null;
  model_cached: boolean;
  hf_connected?: boolean;
  hf_token_prefix?: string | null;
  hf_model?: string;
  mode?: string;
  key_count: number;
  billing: string;
}

interface CoderBridgeKey {
  id: string;
  name: string;
  key_prefix: string;
  created_at: string;
  last_used_at: string | null;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
}

/**
 * Turns a failed coder-bridge proxy response into an actionable message:
 * 401/403 means the backend rejected the session (auth setup), while
 * `offline: true` / 5xx means the backend itself was unreachable.
 */
async function describeCoderBridgeFailure(response: Response): Promise<string> {
  let payload: { error?: unknown; detail?: unknown; offline?: unknown } = {};
  try {
    payload = await response.json();
  } catch {
    // non-JSON error body (e.g. an HTML error page)
  }
  const detail =
    typeof payload.detail === "string"
      ? payload.detail
      : typeof payload.error === "string"
        ? payload.error
        : null;
  if (response.status === 401 || response.status === 403) {
    const base =
      "Backend rejected the session. Sign in and make sure AUTH_SECRET is the same on the web app and the backend.";
    // The proxy stamps x-artemis-bridge-auth on auth rejections to explain
    // exactly why no bridge JWT was attached to the upstream request.
    const bridgeAuth = response.headers.get("x-artemis-bridge-auth");
    const hints: Record<string, string> = {
      "no-secret": " AUTH_SECRET is not set on the web app — add it to the web environment (and to the backend) with the same value.",
      "no-cookie": " No sign-in cookie was sent — sign in again, then retry.",
      "jwt-cookie": " The session cookie is stale/invalid — sign out and sign in again.",
      "invalid-session": " Your sign-in session expired or is unknown — sign out and sign in again.",
      "mint-error": " The web app could not mint the backend bridge token (see server logs).",
    };
    return bridgeAuth && hints[bridgeAuth] ? base + hints[bridgeAuth] : base;
  }
  if (payload.offline === true || response.status >= 500) {
    return detail
      ? `Could not connect to the backend coder bridge: ${detail}`
      : "Could not connect to the backend coder bridge.";
  }
  return detail || "Could not connect to the backend coder bridge.";
}

export default function ApiKeysPage() {
  const t = useTranslations("settings");
  const copyText = useCopyText();
  const newKeyRef = useRef<HTMLElement>(null);
  const { data: session, isPending, refetch } = useSession();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);
  const [coderBridge, setCoderBridge] = useState<CoderBridgeStatus | null>(null);
  const [hfTokenInput, setHfTokenInput] = useState("");
  const [hfModelInput, setHfModelInput] = useState("Qwen/Qwen2.5-Coder-32B-Instruct");
  const [hfModeInput, setHfModeInput] = useState("auto");
  const [hfSaving, setHfSaving] = useState(false);
  const [coderKeys, setCoderKeys] = useState<CoderBridgeKey[]>([]);
  const [newCoderKey, setNewCoderKey] = useState<string | null>(null);
  const [coderKeyBusy, setCoderKeyBusy] = useState(false);
  const [coderBridgeError, setCoderBridgeError] = useState<string | null>(null);
  const emailVerified = session?.user?.emailVerified === true;

  const loadKeys = useCallback(async () => {
    setIsFetching(true);
    try {
      const response = await fetch("/api/api-keys", { cache: "no-store" });
      if (!response.ok) throw new Error(t("apiKeys.loadFailed"));
      const data = await response.json();
      setKeys(data.api_keys || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("apiKeys.loadFailed"));
    } finally {
      setIsFetching(false);
    }
  }, [t]);

  const loadCoderBridge = useCallback(async () => {
    const headers = getBackendRequestHeaders();
    try {
      const [statusRes, keysRes] = await Promise.all([
        fetch("/api/coder-bridge/status", { cache: "no-store", headers }),
        fetch("/api/coder-bridge/keys", { cache: "no-store", headers }),
      ]);
      if (!statusRes.ok) throw new Error(await describeCoderBridgeFailure(statusRes));
      if (!keysRes.ok) throw new Error(await describeCoderBridgeFailure(keysRes));
      const status = await statusRes.json();
      const keyData = await keysRes.json();
      setCoderBridge(status);
      setCoderKeys(Array.isArray(keyData.api_keys) ? keyData.api_keys : []);
      setCoderBridgeError(null);
    } catch (err) {
      setCoderBridgeError(err instanceof Error ? err.message : "Coder bridge is unavailable.");
    }
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      loadKeys();
      loadCoderBridge();
    }
  }, [session?.user?.id, loadKeys, loadCoderBridge]);

  // Re-probe the coder bridge when the user changes the backend URL in
  // settings so this page reflects the new target immediately.
  useEffect(() => {
    const onBackendChanged = () => {
      if (session?.user?.id) loadCoderBridge();
    };
    window.addEventListener("artemis:backend-changed", onBackendChanged);
    return () => window.removeEventListener("artemis:backend-changed", onBackendChanged);
  }, [session?.user?.id, loadCoderBridge]);

  const createCoderKey = async () => {
    setCoderKeyBusy(true);
    setNewCoderKey(null);
    try {
      const response = await fetch("/api/coder-bridge/keys", {
        method: "POST",
        headers: getBackendRequestHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ name: "DeepSeek Harness local coder" }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not generate coder API key.");
      setNewCoderKey(data.key);
      await loadCoderBridge();
    } catch (err) {
      setCoderBridgeError(err instanceof Error ? err.message : "Could not generate coder API key.");
    } finally {
      setCoderKeyBusy(false);
    }
  };

  const revokeCoderKey = async (id: string) => {
    setCoderKeyBusy(true);
    try {
      const response = await fetch(`/api/coder-bridge/keys/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getBackendRequestHeaders(),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || "Could not revoke coder API key.");
      if (newCoderKey) setNewCoderKey(null);
      await loadCoderBridge();
    } catch (err) {
      setCoderBridgeError(err instanceof Error ? err.message : "Could not revoke coder API key.");
    } finally {
      setCoderKeyBusy(false);
    }
  };

  const copyCoderValue = async (value: string) => {
    await copyText(value);
  };

  const verifyAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!session?.user.email) throw new Error(t("apiKeys.sendFailed"));
      setProgress(50);
      const result = await authClient.sendVerificationEmail({
        email: session.user.email,
        callbackURL: "/settings/api-keys",
      });
      if (result.error) throw new Error(result.error.message || t("apiKeys.sendFailed"));
      setVerificationSent(true);
      setProgress(95);
    },
    { successMessage: t("apiKeys.verifySent"), autoClearMs: 5000 },
  );

  const createAction = useAsyncAction(
    async ({ setProgress }) => {
      if (!emailVerified) throw new Error(t("apiKeys.verifyTitle"));
      setNewKey(null);
      setCopied(false);
      setProgress(45);
      const response = await fetch("/api/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || t("apiKeys.defaultName") }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.detail || t("apiKeys.createFailed"));
      }
      setNewKey(data.api_key?.key ?? null);
      setName("");
      setProgress(85);
      await loadKeys();
    },
    { successMessage: t("apiKeys.createdTitle"), autoClearMs: 4000 },
  );

  const revokeAction = useAsyncAction(
    async ({ setProgress }, id: string) => {
      setProgress(50);
      const response = await fetch(`/api/api-keys/${id}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data?.detail || t("apiKeys.revokeFailed"));
      }
      setProgress(90);
      await loadKeys();
    },
    { successMessage: "API key revoked.", autoClearMs: 4000 },
  );

  useEffect(() => {
    const verificationError = new URLSearchParams(window.location.search).get("error");
    if (verificationError === "TOKEN_EXPIRED" || verificationError === "INVALID_TOKEN") {
      setError(t("apiKeys.invalidLink"));
    }
  }, [t]);

  const handleCopy = async () => {
    if (!newKey) return;
    const outcome = await copyText(newKey, newKeyRef.current);
    if (outcome !== "copied") {
      setCopied(false);
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateOpenChange = (open: boolean) => {
    setCreateOpen(open);
    if (!open) {
      // Shown once: closing the dialog forgets the key.
      setNewKey(null);
      setName("");
      setCopied(false);
    }
  };

  if (isPending) {
    return <PageSkeleton variant="list" cards={3} />;
  }

  if (!session?.user) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-24 text-center">
        <p className="text-muted-foreground mb-4">{t("apiKeys.signIn")}</p>
        <Link href="/sign-in">
          <Button>{t("apiKeys.signInAction")}</Button>
        </Link>
      </main>
    );
  }

  const activeRunning = verifyAction.running || createAction.running || revokeAction.running;
  const activeProgress = verifyAction.running
    ? verifyAction.progress
    : createAction.running
      ? createAction.progress
      : revokeAction.progress;
  const activeReply =
    verifyAction.reply ||
    createAction.reply ||
    revokeAction.reply ||
    (error ? { tone: "error" as const, message: error } : null);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8 space-y-6">
      <StudioPageHeader
        title={t("apiKeys.title")}
        subtitle={t("apiKeys.keysIntro")}
        icon={<KeyRound className="size-5" />}
        actions={
          <>
            {DOCS.map((doc) => (
              <Button key={doc.href} asChild size="sm" variant="ghost">
                <a href={doc.href} target="_blank" rel="noreferrer">
                  {t(`apiKeys.${doc.labelKey}`)}
                  <ArrowUpRight className="ml-1 size-3.5 opacity-60" aria-hidden />
                </a>
              </Button>
            ))}
            <Button size="sm" onClick={() => setCreateOpen(true)} disabled={!emailVerified}>
              <Plus className="mr-1.5 size-4" />
              {t("apiKeys.createKey")}
            </Button>
          </>
        }
      />

      <InteractiveReply
        running={activeRunning}
        progress={activeProgress}
        loadingLabel={
          verifyAction.running
            ? t("apiKeys.sending")
            : createAction.running
              ? t("apiKeys.creating")
              : "Revoking API key..."
        }
        reply={activeReply}
        onDismiss={() => {
          verifyAction.clearReply();
          createAction.clearReply();
          revokeAction.clearReply();
          setError(null);
        }}
      />

      {!emailVerified && (
        <Alert className="border-0 bg-muted/40">
          <AlertDescription>
            <p className="font-medium">{t("apiKeys.verifyTitle")}</p>
            <p className="mt-1">{t("apiKeys.verifyBody", { email: session.user.email })}</p>
            {verificationSent && (
              <p role="status" className="mt-2">{t("apiKeys.verifySent")}</p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => void verifyAction.run()} disabled={verifyAction.running}>
                {verifyAction.running ? t("apiKeys.sending") : verificationSent ? t("apiKeys.resendVerification") : t("apiKeys.sendVerification")}
              </Button>
              <Button variant="ghost" onClick={() => void refetch()}>
                {t("apiKeys.verified")}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      <AssistantConnect />

      <StudioSurface className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold">Local Coder API · DeepSeek Harness</h2>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-muted-foreground">
              Exposes your fully cached Qwen coder as an OpenAI Chat Completions endpoint. The model runs on this backend; Artemis does not forward prompts to a paid model provider.
            </p>
          </div>
          <Button size="sm" onClick={() => void createCoderKey()} disabled={!emailVerified || coderKeyBusy}>
            <Plus className="mr-1.5 size-4" />
            {coderKeyBusy ? "Working…" : "Generate coder key"}
          </Button>
        </div>

        {!emailVerified && (
          <p className="text-xs text-amber-600">Verify your email before generating or revoking coder keys.</p>
        )}
        {coderBridgeError && <p role="status" className="text-xs text-destructive">{coderBridgeError}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-background/50 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">OpenAI-compatible Base URL</p>
            <div className="mt-1 flex gap-2">
              <Input readOnly value={coderBridge?.base_url || "Connect to the Python backend to load its endpoint"} className="font-mono text-xs" />
              {coderBridge?.base_url && <Button size="icon" variant="outline" aria-label="Copy coder API base URL" onClick={() => void copyCoderValue(coderBridge.base_url)}><Copy className="size-3.5" /></Button>}
            </div>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/50 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Active coder model</p>
            <p className="mt-2 break-all font-mono text-xs">
              {coderBridge?.model || "No local model cached & no HF token connected"}
            </p>
            {!coderBridge?.model_cached && !coderBridge?.hf_connected && (
              <p className="mt-1 text-[11px] text-amber-600">Connect a Hugging Face token below to use Qwen via HF Router, or download Qwen 2.5 Coder under Settings → GPU Models.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-border/60 bg-background/50 p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold">Hugging Face + Qwen Router (OpenAI-Compatible)</p>
              <p className="text-[11px] text-muted-foreground">
                {coderBridge?.hf_connected
                  ? `Connected (${coderBridge.hf_token_prefix || "hf_..."}) · Mode: ${coderBridge.mode || "auto"}`
                  : "Connect your HF token to bypass ZeroGPU quota limits and run Qwen Coder on any OpenAI-compatible client."}
              </p>
            </div>
            {coderBridge?.hf_connected && (
              <Button
                size="sm"
                variant="outline"
                disabled={hfSaving}
                onClick={async () => {
                  setHfSaving(true);
                  try {
                    const res = await fetch("/api/coder-bridge/hf-config", { method: "DELETE" });
                    if (res.ok) {
                      const statusRes = await fetch("/api/coder-bridge/status");
                      if (statusRes.ok) setCoderBridge(await statusRes.json());
                    }
                  } finally {
                    setHfSaving(false);
                  }
                }}
              >
                Disconnect HF
              </Button>
            )}
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input
              type="password"
              placeholder="hf_... (Hugging Face token)"
              value={hfTokenInput}
              onChange={(e) => setHfTokenInput(e.target.value)}
              className="font-mono text-xs"
            />
            <Input
              placeholder="Qwen/Qwen2.5-Coder-32B-Instruct"
              value={hfModelInput}
              onChange={(e) => setHfModelInput(e.target.value)}
              className="font-mono text-xs"
            />
            <div className="flex gap-2">
              <select
                value={hfModeInput}
                onChange={(e) => setHfModeInput(e.target.value)}
                className="h-9 flex-1 rounded-md border border-input bg-background px-2 text-xs"
              >
                <option value="auto">Auto (Local → HF Router)</option>
                <option value="hf_router">HF Router Only</option>
                <option value="local">Local Only</option>
              </select>
              <Button
                size="sm"
                disabled={hfSaving || (!hfTokenInput.trim() && !coderBridge?.hf_connected)}
                onClick={async () => {
                  setHfSaving(true);
                  setCoderBridgeError(null);
                  try {
                    const res = await fetch("/api/coder-bridge/hf-config", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        hf_token: hfTokenInput.trim() || undefined,
                        hf_model: hfModelInput.trim() || "Qwen/Qwen2.5-Coder-32B-Instruct",
                        mode: hfModeInput,
                      }),
                    });
                    if (!res.ok) {
                      setCoderBridgeError(await describeCoderBridgeFailure(res));
                      return;
                    }
                    setHfTokenInput("");
                    const statusRes = await fetch("/api/coder-bridge/status");
                    if (statusRes.ok) setCoderBridge(await statusRes.json());
                  } finally {
                    setHfSaving(false);
                  }
                }}
              >
                {hfSaving ? "Saving…" : "Save HF"}
              </Button>
            </div>
          </div>
        </div>

        {newCoderKey && (
          <div className="rounded-xl border border-primary/40 bg-primary/5 p-3">
            <p className="text-xs font-semibold">Copy this key now. It is shown only once.</p>
            <div className="mt-2 flex gap-2">
              <Input readOnly value={newCoderKey} className="font-mono text-xs" />
              <Button size="icon" aria-label="Copy one-time coder API key" onClick={() => void copyCoderValue(newCoderKey)}><Copy className="size-3.5" /></Button>
            </div>
          </div>
        )}

        <div className="rounded-xl bg-background/50 p-3 text-xs">
          <p className="font-semibold">DeepSeek Harness setup</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            <li>Open Settings → Models → Custom model API.</li>
            <li>Choose OpenAI Chat Completions and paste the Base URL and a generated coder key.</li>
            <li>Select “Fetch available models”; choose the listed Qwen coder model and save.</li>
          </ol>
          <p className="mt-2 break-words text-[11px] text-muted-foreground">
            Required routes: <code>GET /v1/models</code> and <code>POST /v1/chat/completions</code> (SSE responses and function tools supported; output begins after local inference completes). API keys authorize this bridge; they are not paid provider tokens. Compute still uses the backend host’s CPU/GPU resources.
          </p>
        </div>

        {coderKeys.length > 0 && (
          <ul className="space-y-2">
            {coderKeys.map((key) => (
              <li key={key.id} className="flex items-center gap-3 rounded-xl bg-background/60 px-3 py-2.5">
                <KeyRound className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium">{key.name} <code className="ml-1 text-muted-foreground">{key.key_prefix}</code></p>
                  <p className="text-[10px] text-muted-foreground">Created {formatDate(key.created_at)} · Last used {formatDate(key.last_used_at)}</p>
                </div>
                <Button size="sm" variant="ghost" disabled={coderKeyBusy} onClick={() => void revokeCoderKey(key.id)}>
                  <Trash2 className="size-3.5" /><span className="sr-only">Revoke {key.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </StudioSurface>

      <StudioSurface className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="api-keys-title" className="text-sm font-semibold">{t("apiKeys.keysTitle")}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t("apiKeys.keysIntro")}</p>
          </div>
        </div>

        {isFetching ? (
          <Skeleton className="h-12 w-full rounded-xl" />
        ) : keys.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{t("apiKeys.empty")}</p>
        ) : (
          <ul className="space-y-2">
            {keys.map((key) => (
              <li key={key.id} className="flex items-center gap-3 rounded-xl bg-background/60 px-4 py-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground">
                  <KeyRound className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{key.name}</span>
                    <code className="hidden shrink-0 rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground sm:inline">{key.key_prefix}…</code>
                    {key.revoked && <Badge variant="secondary">{t("apiKeys.revoked")}</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {t("apiKeys.meta", { created: formatDate(key.created_at), used: formatDate(key.last_used_at) })}
                  </p>
                </div>
                {!key.revoked && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="shrink-0 text-muted-foreground hover:bg-red-500/10 hover:text-red-500"
                    disabled={revokeAction.running}
                    onClick={() => void revokeAction.run(key.id)}
                  >
                    <Trash2 className="size-3.5" />
                    <span className="sr-only sm:not-sr-only sm:ml-1.5">{t("apiKeys.revoke")}</span>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </StudioSurface>

      <Dialog open={createOpen} onOpenChange={handleCreateOpenChange}>
        <DialogContent className="sm:max-w-lg">
          {newKey ? (
            <>
              <DialogHeader>
                <DialogTitle>{t("apiKeys.createdTitle")}</DialogTitle>
                <DialogDescription>{t("apiKeys.reveal")}</DialogDescription>
              </DialogHeader>
              <div className="flex min-w-0 items-center gap-2">
                <code ref={newKeyRef} tabIndex={-1} className="min-w-0 flex-1 select-text break-all rounded-md border bg-muted px-3 py-2 font-mono text-sm">
                  {newKey}
                </code>
                <Button size="icon" variant="outline" onClick={handleCopy} aria-label={t("apiKeys.copy")}>
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                </Button>
              </div>
              <div className="min-w-0 space-y-2 border-t pt-4">
                <p className="text-sm font-medium">{t("apiKeys.useIn")}</p>
                <KeyClientSetup apiKey={newKey} />
              </div>
              <DialogFooter>
                <Button onClick={() => handleCreateOpenChange(false)}>{t("apiKeys.done")}</Button>
              </DialogFooter>
            </>
          ) : (
            <form
              className="grid gap-4"
              onSubmit={(event) => {
                event.preventDefault();
                void createAction.run();
              }}
            >
              <DialogHeader>
                <DialogTitle>{t("apiKeys.createTitle")}</DialogTitle>
                <DialogDescription>{t("apiKeys.createDescription")}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="key-name">{t("apiKeys.nameLabel")}</Label>
                <Input
                  id="key-name"
                  autoFocus
                  placeholder={t("apiKeys.namePlaceholder")}
                  value={name}
                  maxLength={120}
                  onChange={(e) => setName(e.target.value)}
                  disabled={createAction.running}
                />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => handleCreateOpenChange(false)}>{t("apiKeys.cancel")}</Button>
                <Button type="submit" disabled={createAction.running || !emailVerified}>
                  {createAction.running ? t("apiKeys.creating") : t("apiKeys.create")}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
