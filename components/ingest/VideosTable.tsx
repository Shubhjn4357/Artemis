"use client";

import Link from "next/link";
import { ProjectItem } from "@/lib/api";
import { Video, ExternalLink, Scissors, Trash2 } from "lucide-react";

function YoutubeIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
    </svg>
  );
}

export function VideosTable({
  projects,
  onDelete,
}: {
  projects: ProjectItem[];
  onDelete: (id: string) => void;
}) {
  return (
    <div className="glass-card rounded-2xl border border-white/10 overflow-hidden">
      <div className="p-4 border-b border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Video className="w-4 h-4 text-emerald-400" />
          <h3 className="font-bold text-sm text-white">Videos ({projects.length})</h3>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/5 bg-white/[0.01] text-gray-400 font-mono text-[10px] uppercase">
              <th className="py-3 px-4">Thumbnail</th>
              <th className="py-3 px-4">Description</th>
              <th className="py-3 px-4">Source</th>
              <th className="py-3 px-4">Video Type</th>
              <th className="py-3 px-4">Ratio</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {projects.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-gray-500 font-mono">
                  No video projects found. Paste a video link or drop a file above to begin.
                </td>
              </tr>
            ) : (
              projects.map((proj) => (
                <tr key={proj.id} className="hover:bg-white/[0.02] transition">
                  <td className="py-3 px-4">
                    <div className="w-16 h-10 rounded-lg bg-dark-900 border border-white/10 overflow-hidden flex items-center justify-center">
                      {proj.thumbnail ? (
                        <img
                          src={`/api/backend/media/${encodeURIComponent(proj.thumbnail.split(/[\\/]/).pop() || "")}`}
                          alt={proj.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Video className="w-4 h-4 text-gray-500" />
                      )}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-white max-w-xs truncate">{proj.title}</div>
                    <div className="text-[10px] text-gray-400 font-mono mt-0.5">
                      Created: {proj.created_at} &bull; {proj.duration ? `${proj.duration}s` : "Auto"}
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-[10px] font-medium font-mono">
                      <YoutubeIcon className="w-3 h-3" />
                      <span>{proj.source}</span>
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded-md bg-dark-800 text-gray-300 border border-white/5 font-mono text-[10px]">
                      {proj.video_type}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-gray-400">{proj.aspect_ratio}</td>
                  <td className="py-3 px-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Link
                        href={`/clips?project=${proj.id}`}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 border border-emerald-500/30 font-bold text-[11px] flex items-center gap-1.5 transition"
                      >
                        <Scissors className="w-3 h-3" />
                        <span>View Clips</span>
                      </Link>
                      <button
                        onClick={() => onDelete(proj.id)}
                        className="p-1.5 rounded-lg text-gray-500 hover:text-rose-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
