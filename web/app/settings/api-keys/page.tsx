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

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString();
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

  useEffect(() => {
    if (session?.user?.id) {
      loadKeys();
    }
  }, [session?.user?.id, loadKeys]);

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
