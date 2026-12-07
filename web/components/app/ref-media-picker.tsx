"use client";

import { useRef, useState } from "react";
import { Image as ImageIcon, Link as LinkIcon, Plus, Video, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface ReferenceMedia {
  type: "image" | "video" | "url";
  name: string;
  url: string;
  file?: File;
}

interface Props {
  reference: ReferenceMedia | null;
  onSelect: (ref: ReferenceMedia | null) => void;
  disabled?: boolean;
}

export function RefMediaPicker({ reference, onSelect, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [urlInput, setUrlInput] = useState("");
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      onSelect({ type: "image", name: file.name, url, file });
      setOpen(false);
    }
  };

  const handleVideoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      onSelect({ type: "video", name: file.name, url, file });
      setOpen(false);
    }
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (urlInput.trim()) {
      onSelect({ type: "url", name: urlInput.trim(), url: urlInput.trim() });
      setUrlInput("");
      setOpen(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {/* Hidden file inputs */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleImageFile}
        className="hidden"
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/mp4,video/quicktime,video/webm"
        onChange={handleVideoFile}
        className="hidden"
      />

      {/* Attached Media Chip */}
      {reference && (
        <div className="flex items-center gap-1.5 rounded-full border bg-muted/80 pl-2.5 pr-1.5 py-1 text-xs font-medium">
          {reference.type === "image" && <ImageIcon className="size-3.5 text-blue-500" />}
          {reference.type === "video" && <Video className="size-3.5 text-purple-500" />}
          {reference.type === "url" && <LinkIcon className="size-3.5 text-emerald-500" />}
          <span className="max-w-[120px] truncate">{reference.name}</span>
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="rounded-full p-0.5 hover:bg-muted text-muted-foreground hover:text-foreground"
          >
            <X className="size-3" />
          </button>
        </div>
      )}

      {/* The '+' Popover Trigger */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={disabled}
            className="size-8 rounded-full border border-dashed hover:border-foreground/40 hover:bg-muted/50"
            title="Attach Reference Media or URL"
          >
            <Plus className="size-4" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-2 space-y-1">
          <p className="px-2 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Add Reference Material
          </p>
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted text-left"
          >
            <ImageIcon className="size-4 text-blue-500" />
            <span>Upload Reference Image</span>
          </button>
          <button
            type="button"
            onClick={() => videoInputRef.current?.click()}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs hover:bg-muted text-left"
          >
            <Video className="size-4 text-purple-500" />
            <span>Upload Reference Video</span>
          </button>

          <div className="border-t pt-1.5 mt-1 px-1">
            <form onSubmit={handleUrlSubmit} className="flex gap-1">
              <Input
                placeholder="Paste reference link..."
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                className="h-7 text-[11px]"
              />
              <Button type="submit" size="sm" className="h-7 px-2 text-[11px]">
                Add
              </Button>
            </form>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
