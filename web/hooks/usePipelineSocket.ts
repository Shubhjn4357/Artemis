"use client";

import { useEffect, useState, useRef, useCallback } from "react";

export interface LogEntry {
  id: string;
  timestamp: string;
  message: string;
  type: "info" | "success" | "error";
}

export function usePipelineSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState("Idle");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const wsRef = useRef<WebSocket | null>(null);

  const addLog = useCallback((message: string, type: "info" | "success" | "error" = "info") => {
    setLogs((prev) => [
      ...prev.slice(-100),
      {
        id: Math.random().toString(36).substring(2, 9),
        timestamp: new Date().toLocaleTimeString(),
        message,
        type,
      },
    ]);
  }, []);

  useEffect(() => {
    // Determine WebSocket URL based on current host or standard localhost backend
    const host = typeof window !== "undefined" ? window.location.hostname || "127.0.0.1" : "127.0.0.1";
    const wsUrl = `ws://${host}:8000/ws/progress`;
    let socket: WebSocket;

    function connect() {
      try {
        socket = new WebSocket(wsUrl);
        wsRef.current = socket;

        socket.onopen = () => {
          setIsConnected(true);
          addLog("Connected to local pipeline telemetry engine.", "info");
        };

        socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "pipeline_started") {
              setStatusText("Running Pipeline...");
              setProgress(20);
              addLog(`Started production for: ${data.input_source}`, "info");
            } else if (data.type === "pipeline_completed") {
              setStatusText("Production Complete");
              setProgress(100);
              addLog("All viral deliverables rendered successfully.", "success");
            } else if (data.type === "render_started") {
              setStatusText("Rendering Clip (Intel QSV)...");
              setProgress(60);
              addLog(`Rendering clip ${data.clip_id} with ${data.template} template`, "info");
            } else if (data.type === "render_completed") {
              setStatusText("Render Finished");
              setProgress(100);
              addLog(`Rendered output: ${data.output}`, "success");
            } else if (data.type === "pipeline_error") {
              setStatusText("Pipeline Error");
              addLog(`Error: ${data.error}`, "error");
            }
          } catch {
            // Raw text message
            addLog(event.data, "info");
          }
        };

        socket.onclose = () => {
          setIsConnected(false);
          setTimeout(connect, 3000);
        };
      } catch {
        setTimeout(connect, 3000);
      }
    }

    connect();

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [addLog]);

  return { isConnected, progress, statusText, logs, addLog };
}
