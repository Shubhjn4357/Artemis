"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Video,
  Scissors,
  Star,
  Layers,
  Calendar,
  Clock,
  Settings,
  HelpCircle,
  KeyRound,
  Sparkles,
  ChevronDown,
  Cpu,
} from "lucide-react";

export function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    { label: "Dashboard", href: "/dashboard", icon: Video },
    { label: "All Clips", href: "/clips", icon: Scissors, badge: "AI" },
    { label: "Favorites", href: "/favorites", icon: Star },
  ];

  const toolItems = [
    { label: "Brand Templates", href: "/templates", icon: Layers },
    { label: "Social Scheduler", href: "/scheduler", icon: Calendar },
    { label: "Hardware & Minutes", href: "/usage", icon: Clock },
  ];

  return (
    <aside className="w-64 h-screen border-r border-white/10 glass-panel flex flex-col shrink-0 text-xs select-none">
      {/* Workspace Switcher */}
      <div className="p-4 border-b border-white/5 flex items-center justify-between hover:bg-white/[0.02] cursor-pointer">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold text-sm">
            ⚡
          </div>
          <div>
            <div className="font-bold text-gray-200 flex items-center gap-1.5">
              <span>shubh&apos;s Workspace</span>
            </div>
            <div className="text-[10px] text-gray-400 font-mono">Owner &bull; Free Forever</div>
          </div>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-5">
        {/* Main Navigation */}
        <div className="space-y-1">
          <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
            Library
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between px-3 py-2 rounded-xl font-medium transition ${
                  active
                    ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-400 font-mono">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        {/* Tools Section */}
        <div className="space-y-1">
          <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
            Production Tools
          </div>
          {toolItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl font-medium transition ${
                  active
                    ? "bg-emerald-500/15 text-emerald-400"
                    : "text-gray-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Local Hardware Banner */}
        <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-950/30 to-dark-800 border border-emerald-500/20 space-y-1.5">
          <div className="flex items-center gap-2 text-emerald-400 font-bold">
            <Cpu className="w-3.5 h-3.5" />
            <span className="text-[11px]">100% Free & Unlimited</span>
          </div>
          <p className="text-[10px] text-gray-400 leading-relaxed">
            Runs privately on your computer. No subscription, no cloud fees, and super fast.
          </p>
        </div>
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-white/5 flex items-center justify-between bg-dark-900/60">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-full bg-emerald-500 text-black flex items-center justify-center font-bold text-xs">
            S
          </div>
          <div className="truncate">
            <div className="font-bold text-gray-200 truncate">shubh jain</div>
            <div className="text-[10px] text-gray-400 truncate font-mono">Local Pro Edition</div>
          </div>
        </div>
        <Link href="/settings" className="p-1.5 hover:text-white text-gray-400">
          <Settings className="w-4 h-4" />
        </Link>
      </div>
    </aside>
  );
}
