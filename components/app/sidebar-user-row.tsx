"use client";

import { useState } from "react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { signOut } from "@/lib/auth-client";
import { resetAnalytics } from "@/lib/posthog";
import { ThemeToggle } from "@/components/theme-toggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

function initials(name?: string | null, email?: string | null) {
  const source = name?.trim() || email || "?";
  return source
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

interface SidebarUserRowProps {
  compact: boolean;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

export function SidebarUserRow({ compact, name, email, image }: SidebarUserRowProps) {
  const t = useTranslations("shell");
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      resetAnalytics();
      window.location.assign("/sign-in");
    } catch {
      toast.error(t("user.signOutError"));
      setSigningOut(false);
    }
  };

  return (
    <div className={cn("flex items-center gap-1.5 rounded-lg", compact ? "flex-col" : "px-1 py-0.5")}>
      {image ? (
        <img
          src={image}
          alt=""
          className="size-7 shrink-0 rounded-full object-cover ring-1 ring-border shadow-xs"
        />
      ) : (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-amber-400 text-xs font-semibold text-white shadow-xs">
          {initials(name, email)}
        </span>
      )}
      {!compact && (
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-xs font-medium">{name || t("user.creator")}</p>
          <p className="truncate text-[10px] text-muted-foreground">{email}</p>
        </div>
      )}
      <ThemeToggle tooltipSide={compact ? "right" : "top"} className="size-7 p-1" />
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            aria-label={t("user.signOut")}
            className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-sidebar-accent hover:text-foreground disabled:opacity-50 transition-colors"
          >
            <LogOut className="size-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side={compact ? "right" : "top"}>
          {signingOut ? t("user.signingOut") : t("user.signOut")}
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
