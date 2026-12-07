"use client";

import { useEffect, useState, useRef } from "react";
import {
  Bot,
  Send,
  Sparkles,
  ZoomIn,
  Video,
  Smile,
  Music,
  CheckCircle2,
  X,
  ChevronRight,
  Flame,
} from "lucide-react";
import { ArtemisIcon } from "@/components/brand/artemis-icon";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  actions?: string[];
  timestamp: string;
}

interface OpenChatCutDrawerProps {
  clipId: string;
  currentSettings?: Record<string, any>;
  onApplySettings?: (newSettings: Record<string, any>) => void;
  isOpen: boolean;
  onToggle: () => void;
}

const SUGGESTIONS = [
  { icon: ArtemisIcon, label: "Cut silence (>0.6s)", prompt: "Cut dead air pauses longer than 0.6s and remove filler words" },
  { icon: ZoomIn, label: "1.25x Punch Zoom", prompt: "Add 1.25x punch-in zoom keyframes on emphasis points" },
  { icon: Flame, label: "Hormozi Captions", prompt: "Switch subtitles to Hormozi style with bold yellow highlight" },
  { icon: Video, label: "Add B-Roll", prompt: "Insert relevant B-roll video overlay footage" },
  { icon: Smile, label: "Meme Reaction", prompt: "Add funny viral meme reaction clip" },
  { icon: Music, label: "Auto-Duck Music", prompt: "Auto-duck background music -16dB under dialogue" },
];

export function OpenChatCutDrawer({
  clipId,
  currentSettings,
  onApplySettings,
  isOpen,
  onToggle,
}: OpenChatCutDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "msg_init",
      sender: "ai",
      text: "Hi! I'm your OpenChatCut video co-pilot. Tell me what to edit, cut, zoom, or style on this clip.",
      timestamp: "Just now",
    },
  ]);
  const [input, setInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen]);

  const sendMessage = async (promptText: string) => {
    const text = promptText.trim();
    if (!text || isProcessing) return;

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      sender: "user",
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsProcessing(true);

    try {
      const res = await fetch("/api/chatcut/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clip_id: clipId,
          prompt: text,
          current_settings: currentSettings,
        }),
      });

      if (!res.ok) throw new Error("Command failed");
      const data = await res.json();

      const aiMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        sender: "ai",
        text: data.reply || "Timeline edits applied successfully.",
        actions: data.actions_executed || [],
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setMessages((prev) => [...prev, aiMsg]);
      if (data.updated_settings && onApplySettings) {
        onApplySettings(data.updated_settings);
      }
      toast.success("Applied edits to video timeline!");
    } catch {
      const errMsg: ChatMessage = {
        id: `err_${Date.now()}`,
        sender: "ai",
        text: "Could not apply edit. Please ensure backend server is active.",
        timestamp: "Now",
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  if (!isOpen) {
    return (
      <Button
        onClick={onToggle}
        className="fixed bottom-6 right-6 z-40 rounded-full h-11 px-4 bg-primary text-primary-foreground shadow-xl hover:scale-105 transition-all gap-2 text-xs font-semibold"
      >
        <Bot className="h-4 w-4" />
        AI Video ChatCut
      </Button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 w-96 max-w-[calc(100vw-2rem)] rounded-2xl border bg-card/95 backdrop-blur-md shadow-2xl flex flex-col h-[520px] overflow-hidden border-border/80 animate-in slide-in-from-bottom-4 duration-200">
      {/* Header */}
      <div className="p-4 border-b bg-muted/30 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <span className="font-bold text-xs text-foreground block">OpenChatCut Agent</span>
            <span className="text-[10px] text-muted-foreground">Natural Language Timeline Editing</span>
          </div>
        </div>
        <Button size="icon" variant="ghost" onClick={onToggle} className="h-7 w-7 text-muted-foreground">
          <X className="h-4 w-4" />
        </Button>
      </div>

      {/* Quick Action Chips */}
      <div className="p-3 border-b bg-background/50 overflow-x-auto flex gap-1.5 shrink-0 scrollbar-none">
        {SUGGESTIONS.map((s, idx) => {
          const Icon = s.icon;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => sendMessage(s.prompt)}
              disabled={isProcessing}
              className="inline-flex items-center gap-1 rounded-full border bg-card/80 px-2.5 py-1 text-[10px] font-semibold text-muted-foreground hover:border-primary/50 hover:text-foreground transition-all shrink-0"
            >
              <Icon className="h-3 w-3 text-primary" />
              <span>{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Message History */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}
          >
            <div
              className={`rounded-2xl px-3.5 py-2.5 max-w-[85%] leading-relaxed ${
                m.sender === "user"
                  ? "bg-primary text-primary-foreground rounded-br-none"
                  : "bg-muted/70 text-foreground rounded-bl-none border"
              }`}
            >
              <p>{m.text}</p>
              {m.actions && m.actions.length > 0 && (
                <div className="mt-2 pt-2 border-t border-border/40 space-y-1 text-[11px]">
                  {m.actions.map((act, i) => (
                    <div key={i} className="flex items-center gap-1.5 text-emerald-400 font-medium">
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                      <span>{act}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <span className="text-[9px] text-muted-foreground mt-1 px-1">{m.timestamp}</span>
          </div>
        ))}

        {isProcessing && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground italic pl-1">
            <Sparkles className="h-3.5 w-3.5 text-primary animate-spin" />
            Analyzing video and executing cuts...
          </div>
        )}
      </div>

      {/* Input Form */}
      <div className="p-3 border-t bg-muted/20 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex gap-2"
        >
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="e.g. Cut long pauses and add zoom..."
            disabled={isProcessing}
            className="text-xs h-9"
          />
          <Button
            type="submit"
            disabled={!input.trim() || isProcessing}
            size="icon"
            className="h-9 w-9 bg-primary text-primary-foreground shrink-0"
          >
            <Send className="h-3.5 w-3.5" />
          </Button>
        </form>
      </div>
    </div>
  );
}
