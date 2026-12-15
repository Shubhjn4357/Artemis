"use client";

import React, { useEffect, useState } from "react";
import { Check, Code2, Copy, Sparkles, X } from "lucide-react";
import { backendFetch } from "@/lib/backend-url-client";
import {
  CppSourceFile,
  CppStyleDetail,
  CppStyleSummary,
  formatStyleNumber,
} from "@/lib/cpp-styles-types";

interface ScreeningInspectorProps {
  style: CppStyleSummary;
  onFindSimilar: (style: CppStyleSummary) => void;
  onClose: () => void;
}

export function ScreeningInspector({ style, onFindSimilar, onClose }: ScreeningInspectorProps) {
  const [detail, setDetail] = useState<CppStyleDetail | null>(null);
  const [sourceFiles, setSourceFiles] = useState<CppSourceFile[]>([]);
  const [showCode, setShowCode] = useState(false);
  const [loadingSource, setLoadingSource] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    let active = true;
    backendFetch(`/api/cpp-styles/${style.number}`)
      .then((r: Response) => (r.ok ? r.json() : null))
      .then((json: { ok?: boolean; style?: CppStyleDetail } | null) => {
        if (active && json?.style) setDetail(json.style);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [style.number]);

  const loadSource = async () => {
    if (sourceFiles.length > 0) {
      setShowCode((v) => !v);
      return;
    }
    setLoadingSource(true);
    try {
      const res = await backendFetch(`/api/cpp-styles/${style.number}/source`);
      if (res.ok) {
        const json = (await res.json()) as { files?: CppSourceFile[] };
        setSourceFiles(json.files ?? []);
        setShowCode(true);
      }
    } finally {
      setLoadingSource(false);
    }
  };

  const mainCpp = sourceFiles.find((f) => f.language === "cpp") ?? sourceFiles[0];

  const copyCpp = async () => {
    if (!mainCpp) return;
    await navigator.clipboard.writeText(mainCpp.content);
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  };

  const r = detail?.raw_recipe?.recipe;

  return (
    <aside className="h-full w-full overflow-y-auto border-t border-white/10 bg-[#19191d] p-5 text-[14px] leading-relaxed text-[#cfd0ca] lg:w-[360px] lg:shrink-0 lg:border-l lg:border-t-0">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-[#ffdb86]">Style #{formatStyleNumber(style.number)}</span>
          <h3 className="font-serif text-xl leading-tight text-[#faf6ec]">{style.name}</h3>
          {style.title && style.title !== style.name && (
            <p className="mt-0.5 text-xs text-[#9d9da6]">{style.title}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#28282d] text-[#dfdfe2] hover:text-[#ffdb86]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {style.description && <p className="text-[13.5px] text-[#e5e2d7]">{style.description}</p>}

      {style.palette.length > 0 && (
        <div className="mt-3 flex items-center gap-1.5">
          {style.palette.map((hex, i) => (
            <span
              key={`${hex}-${i}`}
              title={hex}
              className="h-4 w-7 rounded border border-white/15"
              style={{ backgroundColor: hex }}
            />
          ))}
        </div>
      )}

      <dl className="mt-4 space-y-2.5 border-t border-white/10 pt-3 text-xs">
        {style.mechanism && (
          <div>
            <dt className="font-semibold text-[#ffdb86]">Mechanism</dt>
            <dd className="text-[#d6d7d0]">{style.mechanism}</dd>
          </div>
        )}
        {r?.form && (
          <div>
            <dt className="font-semibold text-[#ffdb86]">Form</dt>
            <dd className="text-[#d6d7d0]">{r.form}</dd>
          </div>
        )}
        {r?.surface && (
          <div>
            <dt className="font-semibold text-[#ffdb86]">Surface</dt>
            <dd className="text-[#d6d7d0]">{r.surface}</dd>
          </div>
        )}
        {r?.optics && (
          <div>
            <dt className="font-semibold text-[#ffdb86]">Optics</dt>
            <dd className="text-[#d6d7d0]">{r.optics}</dd>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {[style.collection, style.mood, style.scale, style.camera, style.light, style.movement]
            .filter(Boolean)
            .map((chip) => (
              <span key={chip} className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] text-[#e2e2e7]">
                {chip}
              </span>
            ))}
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
        <button
          type="button"
          onClick={() => onFindSimilar(style)}
          className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium text-[#faf8f2] transition hover:border-[#ffdb86] hover:text-[#ffdb86]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          More like this
        </button>
        <button
          type="button"
          onClick={loadSource}
          disabled={loadingSource}
          className="flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-xs font-medium text-[#faf8f2] transition hover:border-[#ffdb86] hover:text-[#ffdb86] disabled:opacity-50"
        >
          <Code2 className="h-3.5 w-3.5" />
          {loadingSource ? "Extracting…" : showCode ? "Hide C++20 Source" : "Inspect C++20 Source"}
        </button>
      </div>

      {showCode && mainCpp && (
        <div className="mt-3 rounded-xl border border-white/15 bg-[#0e0e12] p-3">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs text-[#bcbcc2]">
            <span className="truncate font-mono">{mainCpp.path} ({mainCpp.lines} lines)</span>
            <button
              type="button"
              onClick={copyCpp}
              className="flex items-center gap-1 rounded px-2 py-0.5 text-[#ffdb86] hover:bg-white/10"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? "Copied" : "Copy"}
            </button>
          </div>
          <pre className="max-h-56 overflow-auto font-mono text-[11px] leading-relaxed text-[#d7d9cf]">
            {mainCpp.content.slice(0, 8000)}
          </pre>
        </div>
      )}
    </aside>
  );
}
