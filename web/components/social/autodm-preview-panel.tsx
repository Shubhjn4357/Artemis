"use client";

import { Copy, Webhook } from "lucide-react";
import { CollapsiblePanel, StudioSurface } from "@/components/studio/studio-surface";
import { Button } from "@/components/ui/button";

interface AutoDmPreviewPanelProps {
  requireFollow: boolean;
  followPromptText: string;
  dmText: string;
  dmButtonLabel: string;
  dmButtonUrl: string;
  webhookUrl: string;
  onCopyWebhook: () => void;
}

export function AutoDmPreviewPanel({
  requireFollow,
  followPromptText,
  dmText,
  dmButtonLabel,
  dmButtonUrl,
  webhookUrl,
  onCopyWebhook,
}: AutoDmPreviewPanelProps) {
  return (
    <div className="space-y-4">
      <StudioSurface className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Live DM Preview</h2>
          <p className="text-xs text-muted-foreground">What the user sees in Instagram DM</p>
        </div>

        <div className="space-y-3 rounded-2xl bg-background/70 p-3.5 text-xs">
          {requireFollow && (
            <div className="space-y-1.5 rounded-xl bg-muted/45 p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                If Not Following Yet
              </p>
              <p className="text-foreground">{followPromptText}</p>
              <span className="inline-block rounded-full bg-primary/12 px-2.5 py-1 text-[11px] font-medium text-primary">
                I&apos;m Following
              </span>
            </div>
          )}

          <div className="space-y-2 rounded-xl bg-muted/60 p-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {requireFollow ? "After Follow Verified" : "Instant DM"}
            </p>
            <p className="whitespace-pre-wrap text-foreground">{dmText || "Your message..."}</p>
            {dmButtonLabel.trim() && dmButtonUrl.trim() && (
              <div className="rounded-lg bg-background/80 py-1.5 text-center font-medium text-primary">
                {dmButtonLabel}
              </div>
            )}
          </div>
        </div>
      </StudioSurface>

      <CollapsiblePanel
        title="Meta Webhook Setup"
        subtitle="Runs on Cloudflare Free Worker"
        icon={<Webhook className="size-4" />}
      >
        <div className="space-y-3 pt-1 text-xs">
          <div>
            <p className="font-medium text-muted-foreground">Callback URL</p>
            <div className="mt-1.5 flex items-center gap-1.5">
              <code className="flex-1 truncate rounded-lg bg-background/70 px-2.5 py-1.5">
                {webhookUrl}
              </code>
              <Button
                type="button"
                size="icon"
                variant="secondary"
                aria-label="Copy webhook URL"
                onClick={onCopyWebhook}
                className="size-8 shrink-0"
              >
                <Copy className="size-3.5" />
              </Button>
            </div>
          </div>
          <div>
            <p className="font-medium text-muted-foreground">Verify Token</p>
            <code className="mt-1 block rounded-lg bg-background/70 px-2.5 py-1.5 text-[11px]">
              Set via INSTAGRAM_WEBHOOK_VERIFY_TOKEN secret
            </code>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Subscribe to <strong>comments</strong> and <strong>messages</strong> in Meta Developer
            Console → Webhooks.
          </p>
        </div>
      </CollapsiblePanel>
    </div>
  );
}
