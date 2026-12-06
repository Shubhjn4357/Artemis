import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, activeSchema } from "@/lib/db/client";
import { ensureDatabase } from "@/lib/db/init";
import {
  buildRewardMessagePayload,
  checkUserFollowsBusiness,
  getInstagramSession,
  logAutoDmExecution,
  matchesRuleKeywords,
  sendInstagramMessage,
  sendPublicCommentReply,
} from "@/lib/instagram-autodm";

export const dynamic = "force-dynamic";

async function verifyMetaSignature(rawBody: string, headerSig: string | null): Promise<boolean> {
  const secret = (process.env.INSTAGRAM_APP_SECRET || process.env.FACEBOOK_APP_SECRET || "").trim();
  if (!secret) return true; // Skip if secret not configured on worker
  if (!headerSig || !headerSig.startsWith("sha256=")) return false;

  const expectedHex = headerSig.slice(7).toLowerCase();
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(rawBody));
  const actualHex = Array.from(new Uint8Array(sigBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return actualHex === expectedHex;
}

async function getWebhookVerifyToken(): Promise<string> {
  const envToken = (process.env.INSTAGRAM_WEBHOOK_VERIFY_TOKEN || "").trim();
  if (envToken) return envToken;
  try {
    await ensureDatabase();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const database = db as any;
    const rows = await database
      .select()
      .from(activeSchema.systemSettings)
      .where(eq(activeSchema.systemSettings.key, "instagram_webhook_verify_token"))
      .limit(1);
    return String(rows?.[0]?.value || "").trim();
  } catch {
    return "";
  }
}

/**
 * Meta Webhook Verification Handshake
 */
export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("hub.mode");
  const token = req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = req.nextUrl.searchParams.get("hub.challenge");
  const expectedToken = await getWebhookVerifyToken();

  if (mode === "subscribe" && expectedToken && token === expectedToken && challenge) {
    return new NextResponse(challenge, { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

interface AutoDmRuleRow {
  id: string;
  mediaId: string;
  triggerType: string;
  keywordsJson: string;
  matchMode: string;
  requireFollow: number;
  followPromptText: string | null;
  publicReplyEnabled: number;
  publicReplyVariationsJson: string | null;
  dmText: string;
  dmButtonLabel: string | null;
  dmButtonUrl: string | null;
  isActive: number;
}

/**
 * Meta Instagram Webhook Event Processor (Comments + DMs + Follow-Gate Postbacks)
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const sigOk = await verifyMetaSignature(rawBody, req.headers.get("x-hub-signature-256"));
  if (!sigOk) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  let payload: { entry?: Array<Record<string, unknown>> } = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const ig = await getInstagramSession();
  if (!ig) {
    return NextResponse.json({ ok: true, skipped: "Instagram not connected" });
  }

  await ensureDatabase();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const database = db as any;
  const rules: AutoDmRuleRow[] = await database
    .select()
    .from(activeSchema.autoDmRules)
    .where(eq(activeSchema.autoDmRules.isActive, 1));

  if (!rules || rules.length === 0) {
    return NextResponse.json({ ok: true, skipped: "No active rules" });
  }

  for (const entry of payload.entry || []) {
    // 1. Handle Comment & Live Comment Triggers
    const changes = Array.isArray(entry.changes) ? entry.changes : [];
    for (const ch of changes as Array<{ field?: string; value?: Record<string, unknown> }>) {
      if (ch.field !== "comments" && ch.field !== "live_comments") continue;
      const val = ch.value || {};
      const commentId = String(val.id || "");
      const text = String(val.text || "");
      const from = (val.from || {}) as { id?: string; username?: string };
      const media = (val.media || {}) as { id?: string };
      const senderId = String(from.id || "");
      const senderUsername = String(from.username || "");
      const mediaId = String(media.id || "");

      if (!commentId || senderId === ig.accountId) continue;

      const matched = rules.find(
        (r) =>
          (r.triggerType === "keyword_comment" || r.triggerType === "any_comment") &&
          (r.mediaId === "ALL" || r.mediaId === mediaId) &&
          matchesRuleKeywords(text, r.triggerType, r.keywordsJson, r.matchMode)
      );
      if (!matched) continue;

      // Optional public comment reply (random variation)
      if (matched.publicReplyEnabled === 1) {
        try {
          const vars = JSON.parse(matched.publicReplyVariationsJson || "[]");
          if (Array.isArray(vars) && vars.length > 0) {
            const pick = String(vars[Math.floor(Math.random() * vars.length)] || "");
            await sendPublicCommentReply(ig, commentId, pick);
          }
        } catch {
          // ignore invalid variations JSON
        }
      }

      // Optional Follow-Gate check
      if (matched.requireFollow === 1 && senderId) {
        const follow = await checkUserFollowsBusiness(ig, senderId);
        if (!follow.isFollower) {
          const gateMsg = {
            text:
              matched.followPromptText ||
              "Hey! Follow our page first, then tap 'I'm Following' below to unlock your link.",
            quick_replies: [
              {
                content_type: "text",
                title: "I'm Following ✅",
                payload: `AUTODM_VERIFY:${matched.id}`,
              },
            ],
          };
          const res = await sendInstagramMessage(ig, { comment_id: commentId }, gateMsg);
          await logAutoDmExecution({
            ruleId: matched.id,
            mediaId,
            senderId,
            senderUsername,
            triggerText: text,
            followChecked: follow.checked,
            isFollower: false,
            status: res.ok ? "follow_prompted" : "failed",
            errorMessage: res.error,
          });
          continue;
        }
      }

      const dmPayload = buildRewardMessagePayload(matched);
      const res = await sendInstagramMessage(ig, { comment_id: commentId }, dmPayload);
      await logAutoDmExecution({
        ruleId: matched.id,
        mediaId,
        senderId,
        senderUsername,
        triggerText: text,
        followChecked: matched.requireFollow === 1,
        isFollower: true,
        status: res.ok ? "sent" : "failed",
        errorMessage: res.error,
      });
    }

    // 2. Handle Direct Messages & Follow-Gate Quick-Reply Verification
    const messaging = Array.isArray(entry.messaging) ? entry.messaging : [];
    for (const msgEvent of messaging as Array<Record<string, unknown>>) {
      const sender = (msgEvent.sender || {}) as { id?: string };
      const senderId = String(sender.id || "");
      if (!senderId || senderId === ig.accountId) continue;

      const messageObj = (msgEvent.message || {}) as {
        text?: string;
        is_echo?: boolean;
        quick_reply?: { payload?: string };
      };
      if (messageObj.is_echo) continue;

      const qrPayload = String(messageObj.quick_reply?.payload || "");
      if (qrPayload.startsWith("AUTODM_VERIFY:")) {
        const ruleId = qrPayload.replace("AUTODM_VERIFY:", "").trim();
        const rule = rules.find((r) => r.id === ruleId);
        if (!rule) continue;

        const follow = await checkUserFollowsBusiness(ig, senderId);
        if (!follow.isFollower) {
          const retryRes = await sendInstagramMessage(
            ig,
            { id: senderId },
            {
              text: "Looks like you haven't followed yet! Follow our profile and tap below again.",
              quick_replies: [
                { content_type: "text", title: "I'm Following ✅", payload: `AUTODM_VERIFY:${rule.id}` },
              ],
            }
          );
          await logAutoDmExecution({
            ruleId: rule.id,
            senderId,
            triggerText: "Follow verify retry",
            followChecked: follow.checked,
            isFollower: false,
            status: retryRes.ok ? "follow_prompted" : "failed",
            errorMessage: retryRes.error,
          });
          continue;
        }

        const unlockRes = await sendInstagramMessage(ig, { id: senderId }, buildRewardMessagePayload(rule));
        await logAutoDmExecution({
          ruleId: rule.id,
          senderId,
          triggerText: "Follow verified",
          followChecked: true,
          isFollower: true,
          status: unlockRes.ok ? "sent" : "failed",
          errorMessage: unlockRes.error,
        });
        continue;
      }

      const dmText = String(messageObj.text || "");
      if (!dmText) continue;

      const matchedDm = rules.find(
        (r) =>
          r.triggerType === "dm_keyword" &&
          matchesRuleKeywords(dmText, r.triggerType, r.keywordsJson, r.matchMode)
      );
      if (!matchedDm) continue;

      if (matchedDm.requireFollow === 1) {
        const follow = await checkUserFollowsBusiness(ig, senderId);
        if (!follow.isFollower) {
          const gateRes = await sendInstagramMessage(
            ig,
            { id: senderId },
            {
              text:
                matchedDm.followPromptText ||
                "Hey! Please follow our page first, then tap 'I'm Following' below.",
              quick_replies: [
                { content_type: "text", title: "I'm Following ✅", payload: `AUTODM_VERIFY:${matchedDm.id}` },
              ],
            }
          );
          await logAutoDmExecution({
            ruleId: matchedDm.id,
            senderId,
            triggerText: dmText,
            followChecked: follow.checked,
            isFollower: false,
            status: gateRes.ok ? "follow_prompted" : "failed",
            errorMessage: gateRes.error,
          });
          continue;
        }
      }

      const dmRes = await sendInstagramMessage(ig, { id: senderId }, buildRewardMessagePayload(matchedDm));
      await logAutoDmExecution({
        ruleId: matchedDm.id,
        senderId,
        triggerText: dmText,
        followChecked: matchedDm.requireFollow === 1,
        isFollower: true,
        status: dmRes.ok ? "sent" : "failed",
        errorMessage: dmRes.error,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
