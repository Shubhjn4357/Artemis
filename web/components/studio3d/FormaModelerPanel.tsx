"use client";

import React, { useState } from "react";
import { evalFormaScript, type FormaEvalResponse } from "@/lib/studio3d/formaClient";

const DEFAULT_SCRIPT = `flange = box(4, 2, 0.4)
  | mat("brushed_steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)
  | cut(cyl(0.5, 1))
  | cut(cyl(0.25, 1), at=[(-1.4,-0.5,0), (-1.4,0.5,0), (1.4,-0.5,0), (1.4,0.5,0)])`;

export function FormaModelerPanel() {
  const [script, setScript] = useState(DEFAULT_SCRIPT);
  const [unit, setUnit] = useState<"m" | "mm" | "cm" | "in">("m");
  const [outFormat, setOutFormat] = useState<"glb" | "stl" | "obj" | "3mf" | "step">("glb");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FormaEvalResponse | null>(null);

  async function handleRun() {
    setLoading(true);
    setError(null);
    try {
      const res = await evalFormaScript({
        script,
        unit,
        out_format: outFormat,
        strict: true,
        scene: true,
        render_png: true,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Forma evaluation failed");
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!result?.model_base64) return;
    const binary = atob(result.model_base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `forma-${result.job_id}.${result.model_format}`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-zinc-800 bg-zinc-950 p-4 text-zinc-100">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Forma 3D B-Rep Modeler</h3>
          <p className="text-xs text-zinc-400">Headless pure-Rust/WASM CAD &amp; mesh engine</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as "m" | "mm" | "cm" | "in")}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
          >
            <option value="m">m</option>
            <option value="mm">mm</option>
            <option value="cm">cm</option>
            <option value="in">in</option>
          </select>
          <select
            value={outFormat}
            onChange={(e) => setOutFormat(e.target.value as "glb" | "stl" | "obj" | "3mf" | "step")}
            className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
          >
            <option value="glb">.glb</option>
            <option value="step">.step</option>
            <option value="stl">.stl</option>
            <option value="3mf">.3mf</option>
            <option value="obj">.obj</option>
          </select>
          <button
            type="button"
            onClick={handleRun}
            disabled={loading}
            className="rounded bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {loading ? "Evaluating..." : "Build 3D"}
          </button>
        </div>
      </div>

      <textarea
        value={script}
        onChange={(e) => setScript(e.target.value)}
        rows={6}
        spellCheck={false}
        className="w-full rounded border border-zinc-800 bg-zinc-900 p-2 font-mono text-xs text-zinc-100 focus:border-indigo-500 focus:outline-none"
      />

      {error && (
        <div className="rounded border border-red-800 bg-red-950/50 p-2 text-xs text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="flex flex-col gap-2">
          {result.preview_png_base64 && (
            <img
              src={`data:image/png;base64,${result.preview_png_base64}`}
              alt="Forma 4-view studio preview"
              className="w-full rounded border border-zinc-800 bg-black"
            />
          )}
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>{result.stdout || "Watertight build complete"}</span>
            {result.model_base64 && (
              <button
                type="button"
                onClick={handleDownload}
                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
              >
                Download .{result.model_format} ({result.model_bytes ?? 0} B)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
