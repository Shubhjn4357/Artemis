"use client";

import { useState } from "react";
import { Header } from "@/components/Header";
import { Calendar, Clock, Share2, CheckCircle2, Plus, Sparkles, Send } from "lucide-react";

interface ScheduledPost {
  id: string;
  title: string;
  platforms: string[];
  scheduledTime: string;
  status: "scheduled" | "published";
  viralityScore: number;
}

export default function SchedulerPage() {
  const [posts, setPosts] = useState<ScheduledPost[]>([
    {
      id: "post_1",
      title: "Top 10 Funniest iShowSpeed Moments - Part 1",
      platforms: ["TikTok", "YouTube Shorts"],
      scheduledTime: "Today at 06:00 PM (Peak Retention)",
      status: "scheduled",
      viralityScore: 96,
    },
    {
      id: "post_2",
      title: "The Untold Story of Cristiano Ronaldo & Speed",
      platforms: ["Instagram Reels", "TikTok"],
      scheduledTime: "Tomorrow at 12:30 PM",
      status: "scheduled",
      viralityScore: 92,
    },
    {
      id: "post_3",
      title: "Minecraft Parkour Viral Hook Breakdown",
      platforms: ["YouTube Shorts"],
      scheduledTime: "Nov 15 at 08:00 PM",
      status: "published",
      viralityScore: 88,
    },
  ]);

  const [hashtags, setHashtags] = useState("#fyp #viral #shorts #trending #speed");

  return (
    <div className="h-full flex flex-col overflow-hidden bg-dark-900">
      <Header title="Social Scheduler" breadcrumb="Social Scheduler" />

      <main className="flex-1 overflow-y-auto p-8 space-y-6 max-w-5xl mx-auto w-full text-xs">
        {/* Banner */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center font-bold">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xl font-black text-white">Social Scheduler</h2>
              <p className="text-gray-400 mt-0.5">
                Automatically schedule and publish extracted vertical shorts to TikTok, Reels, and Shorts.
              </p>
            </div>
          </div>

          <button className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold flex items-center gap-2 transition shadow-lg shadow-blue-600/20">
            <Plus className="w-3.5 h-3.5" />
            <span>Schedule New Clip</span>
          </button>
        </div>

        {/* AI Hashtag & Optimization Card */}
        <div className="glass-card rounded-2xl border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>AI Tag & Caption Optimizer</span>
            </span>
            <span className="text-[10px] font-mono text-emerald-400 font-bold px-2 py-0.5 rounded bg-emerald-500/20">
              ALGORITHM READY
            </span>
          </div>
          <input
            type="text"
            value={hashtags}
            onChange={(e) => setHashtags(e.target.value)}
            className="w-full bg-dark-900 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
          />
        </div>

        {/* Scheduled Posts Queue */}
        <div className="glass-card rounded-2xl border border-white/10 overflow-hidden">
          <div className="p-4 border-b border-white/5 flex items-center justify-between">
            <h3 className="font-bold text-sm text-white">Upcoming Releases ({posts.length})</h3>
            <span className="text-[10px] font-mono text-gray-400">Timezone: Local System</span>
          </div>

          <div className="divide-y divide-white/5">
            {posts.map((post) => (
              <div key={post.id} className="p-4 flex items-center justify-between hover:bg-white/[0.02] transition">
                <div className="space-y-1">
                  <div className="font-bold text-white text-sm flex items-center gap-2">
                    <span>{post.title}</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono text-[10px] font-bold">
                      🔥 {post.viralityScore}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-gray-400">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-blue-400" />
                      <span>{post.scheduledTime}</span>
                    </span>
                    <span>&bull;</span>
                    <span className="text-gray-300 font-medium">{post.platforms.join(", ")}</span>
                  </div>
                </div>

                <div>
                  {post.status === "scheduled" ? (
                    <span className="px-3 py-1 rounded-full bg-blue-500/20 text-blue-400 font-bold text-[10px] font-mono border border-blue-500/40">
                      SCHEDULED
                    </span>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-400 font-bold text-[10px] font-mono border border-emerald-500/40 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>PUBLISHED</span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
