"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Clapperboard,
  Play,
  Sparkles,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import "@/styles/makeable.css";

const STYLES = [
  { name: "Toon Story Shorts", tag: "Story", bg: "from-sky-500 to-blue-700", rot: "-6deg" },
  { name: "Roblox Stories", tag: "Popular", bg: "from-indigo-500 to-violet-700", rot: "-2deg" },
  { name: "PlayStation 1", tag: "Retro", bg: "from-slate-700 to-indigo-900", rot: "3deg" },
  { name: "Roblox Fast", tag: "Pacing", bg: "from-cyan-500 to-blue-600", rot: "7deg" },
  { name: "3D Explainer", tag: "255M+ Views", bg: "from-emerald-500 to-teal-700", rot: "-3deg" },
  { name: "Roblox Hyper", tag: "Action", bg: "from-amber-500 to-rose-600", rot: "2deg" },
  { name: "Roblox X", tag: "Cinema", bg: "from-violet-600 to-fuchsia-700", rot: "-4deg" },
  { name: "Any style", tag: "Reference", bg: "from-slate-900 to-sky-600", rot: "4deg" },
];

const PRICING_PLANS = [
  {
    name: "Free",
    price: "$0",
    period: "",
    quota: "First 2 finished videos on us",
    note: "Every style, the Director and the editor. No card needed.",
    cta: "Start free",
    featured: false,
  },
  {
    name: "Basic",
    price: "$9.99",
    was: "$18",
    period: "/month",
    quota: "15 videos a month · ~67¢ a video",
    note: "About three Shorts a week. Get a feel for it.",
    cta: "Launch Basic",
    featured: false,
  },
  {
    name: "Pro",
    price: "$24.99",
    period: "/month",
    quota: "40 videos a month · ~63¢ a video",
    note: "2.7× the videos of Basic. About ten Shorts a week.",
    cta: "Launch Pro",
    featured: true,
  },
  {
    name: "Ultra",
    price: "$74.99",
    was: "$104",
    period: "/month",
    quota: "Unlimited videos · Export offline too",
    note: "A Short a day, or several channels at once.",
    cta: "Launch Ultra",
    featured: false,
  },
];

const FAQS = [
  {
    q: "Do I need editing or animation skills?",
    a: "No. Describe the video like you'd brief an editor, and the Director writes the storyboard, builds the scenes, adds music and sound effects, and lets you fix any single shot without redoing the rest.",
  },
  {
    q: "Can I copy the style of a video I like?",
    a: "Yes. Pick Any style, describe the look and pacing or drop in a reference, and tell your own story in that aesthetic.",
  },
  {
    q: "Whose voice is in the video?",
    a: "Use your own recorded voiceover, or connect ElevenLabs / Fish Audio to narrate your script automatically.",
  },
  {
    q: "What counts as a video on my plan?",
    a: "Only a finished export. Making, editing, previewing, and fixing individual shots in the timeline are unlimited.",
  },
];

export default function ArtemisPlansPage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedDay, setSelectedDay] = useState<number>(6);

  return (
    <div className="makeable-landing min-h-screen">
      {/* Top Sticky Nav */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1140px] items-center justify-between px-4 sm:px-6 h-16">
          <Link href="/makeable" className="flex items-center gap-2 font-bold text-lg tracking-tight text-[#101e32]">
            <span className="inline-flex size-8 items-center justify-center rounded-xl bg-[#008bf0] text-white">
              <Clapperboard className="size-4" />
            </span>
            Artemis Director
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#43566a]">
            <a href="#styles" className="hover:text-[#101e32]">Styles</a>
            <a href="#how-it-works" className="hover:text-[#101e32]">How it works</a>
            <a href="#pricing" className="hover:text-[#101e32]">Pricing</a>
            <a href="#faq" className="hover:text-[#101e32]">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/">
              <Button variant="ghost" size="sm" className="text-[#43566a] hidden sm:inline-flex">
                Studio Home
              </Button>
            </Link>
            <Link href="/director">
              <Button size="sm" className="rounded-full bg-[#008bf0] hover:bg-[#0077d4] text-white px-4">
                Open Director
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-[1140px] px-4 sm:px-6 pt-14 pb-16 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#008bf0]/10 px-3 py-1 text-xs font-semibold text-[#008bf0] mb-5">
          <Sparkles className="size-3.5" />
          AI Storyboard, Shots &amp; Timeline Editor
        </span>
        <h1 className="mx-auto max-w-3xl text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight text-[#101e32] leading-[1.08]">
          What will your next YouTube video look like?
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-[#43566a]">
          Make a retro game story, a character short, or a narrated 3D explainer — write the idea, let the Director build every shot, and fix any shot in the timeline.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link href="/director">
            <Button size="lg" className="rounded-full bg-[#008bf0] hover:bg-[#0077d4] text-white px-7 h-12 text-base font-semibold shadow-lg shadow-[#008bf0]/25">
              Launch AI Director <ArrowRight className="ml-2 size-4" />
            </Button>
          </Link>
          <a href="#pricing">
            <Button size="lg" variant="outline" className="rounded-full border-[#dbe3eb] text-[#101e32] px-6 h-12 text-base">
              View Pricing
            </Button>
          </a>
        </div>
        <p className="mt-3 text-xs text-[#43566a]">
          Free to start. Your first 2 videos are on us, no card needed.
        </p>

        {/* Fan-out 9:16 Style Cards */}
        <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-4xl mx-auto">
          {STYLES.slice(0, 4).map((st, idx) => (
            <Link
              key={st.name}
              href={`/director?style=${encodeURIComponent(st.name)}`}
              style={{ transform: `rotate(${idx === 0 ? "-4deg" : idx === 1 ? "-1deg" : idx === 2 ? "1deg" : "4deg"})` }}
              className={`makeable-fan-card relative aspect-[9/14] rounded-2xl bg-gradient-to-br ${st.bg} p-4 text-left text-white shadow-xl flex flex-col justify-between`}
            >
              <span className="self-start rounded-full bg-white/20 backdrop-blur px-2.5 py-0.5 text-[11px] font-semibold">
                {st.tag}
              </span>
              <div>
                <div className="mb-2 inline-flex size-9 items-center justify-center rounded-full bg-white text-[#101e32]">
                  <Play className="size-4 fill-current ml-0.5" />
                </div>
                <p className="font-bold text-sm sm:text-base">{st.name}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* All Styles Grid */}
      <section id="styles" className="mx-auto max-w-[1140px] px-4 sm:px-6 py-16 border-t border-[#dbe3eb]/70">
        <div className="max-w-xl mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#101e32]">The styles in Artemis Director</h2>
          <p className="mt-2 text-sm sm:text-base text-[#43566a]">
            Pick a preset look or choose Any style to match a reference video&apos;s pace and framing.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
          {STYLES.map((st) => (
            <Link
              key={st.name}
              href={`/director?style=${encodeURIComponent(st.name)}`}
              className="group rounded-2xl bg-[#f6f9fc] p-4 transition-all hover:bg-[#edf4fb]"
            >
              <div className={`h-24 rounded-xl bg-gradient-to-br ${st.bg} mb-3 flex items-end p-2.5 text-white`}>
                <span className="text-[11px] font-semibold bg-black/30 px-2 py-0.5 rounded-full">
                  {st.tag}
                </span>
              </div>
              <p className="font-semibold text-sm text-[#101e32] group-hover:text-[#008bf0]">
                {st.name}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* Three Steps + 30 Days Calendar */}
      <section id="how-it-works" className="mx-auto max-w-[1140px] px-4 sm:px-6 py-16 border-t border-[#dbe3eb]/70">
        <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] items-start">
          <div className="space-y-6">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#101e32]">
              Three steps. One finished Short.
            </h2>
            <div className="space-y-4">
              {[
                {
                  n: "1",
                  title: "Tell the Director your idea.",
                  body: "Describe the video like you'd brief an editor and pick a style. Add your voiceover, or have ElevenLabs or Fish Audio read your script.",
                },
                {
                  n: "2",
                  title: "Artemis builds it.",
                  body: "It writes the storyboard, builds and animates every scene, adds music and sound effects, and checks the shots.",
                },
                {
                  n: "3",
                  title: "Fix a shot, then export.",
                  body: "Change only the shot that's wrong and keep the rest. Make frame-exact cuts, then export vertical 9:16 or wide 16:9.",
                },
              ].map((step) => (
                <div key={step.n} className="flex gap-4 rounded-2xl bg-[#f6f9fc] p-5">
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-[#008bf0] text-white text-sm font-bold">
                    {step.n}
                  </span>
                  <div>
                    <h3 className="font-bold text-base text-[#101e32]">{step.title}</h3>
                    <p className="mt-1 text-sm text-[#43566a]">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-[#f6f9fc] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-lg text-[#101e32]">30 days. 30 Shorts.</h3>
                <p className="text-xs text-[#43566a]">Channels grow by posting often. Click any day to plan a Short.</p>
              </div>
              <Wand2 className="size-5 text-[#008bf0]" />
            </div>
            <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
              {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
                <span key={i} className="py-1 font-semibold text-[#43566a]">{d}</span>
              ))}
              {Array.from({ length: 30 }, (_, i) => i + 1).map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`h-8 rounded-lg font-medium transition-colors ${
                    selectedDay === day
                      ? "bg-[#008bf0] text-white"
                      : day < selectedDay
                        ? "bg-[#008bf0]/15 text-[#008bf0]"
                        : "bg-white text-[#101e32] hover:bg-[#e8f2fc]"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
            <div className="rounded-2xl bg-white p-4 flex items-center justify-between text-xs">
              <span className="text-[#43566a]">
                Day {selectedDay}: <strong className="text-[#101e32]">Ready to storyboard</strong>
              </span>
              <Link href="/director" className="font-semibold text-[#008bf0] hover:underline">
                Create Day {selectedDay} →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-[1140px] px-4 sm:px-6 py-16 border-t border-[#dbe3eb]/70">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#101e32]">
            Pick a plan. Cancel any time.
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#43566a]">
            Plans differ only in how many finished videos you export. Making, editing, and fixing shots are unlimited.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PRICING_PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`rounded-3xl p-6 flex flex-col justify-between transition-shadow ${
                plan.featured
                  ? "bg-[#101e32] text-white shadow-2xl ring-2 ring-[#008bf0]"
                  : "bg-[#f6f9fc] text-[#101e32]"
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-lg">{plan.name}</h3>
                  {plan.featured && (
                    <span className="rounded-full bg-[#008bf0] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                      Most Popular
                    </span>
                  )}
                </div>
                <div className="mt-4 flex items-baseline gap-2">
                  {plan.was && (
                    <span className="text-sm line-through opacity-50">{plan.was}</span>
                  )}
                  <span className="text-3xl font-extrabold">{plan.price}</span>
                  {plan.period && <span className="text-sm opacity-70">{plan.period}</span>}
                </div>
                <p className={`mt-2 text-xs font-semibold ${plan.featured ? "text-sky-300" : "text-[#008bf0]"}`}>
                  {plan.quota}
                </p>
                <p className={`mt-3 text-sm ${plan.featured ? "text-slate-300" : "text-[#43566a]"}`}>
                  {plan.note}
                </p>
                <ul className="mt-5 space-y-2 text-xs">
                  {[
                    "Every style + Any style",
                    "AI Director & Shot Editor",
                    "Unlimited making & editing",
                  ].map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className={`size-3.5 shrink-0 ${plan.featured ? "text-sky-400" : "text-[#008bf0]"}`} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link href="/director" className="mt-6 block">
                <Button
                  className={`w-full rounded-full ${
                    plan.featured
                      ? "bg-[#008bf0] hover:bg-[#0077d4] text-white"
                      : "bg-[#101e32] hover:bg-[#1e314d] text-white"
                  }`}
                >
                  {plan.cta}
                </Button>
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-[820px] px-4 sm:px-6 py-16 border-t border-[#dbe3eb]/70">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#101e32] text-center mb-8">FAQs</h2>
        <div className="space-y-2.5">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q} className="rounded-2xl bg-[#f6f9fc]">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-sm sm:text-base text-[#101e32]"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`size-4 shrink-0 text-[#43566a] transition-transform ${open ? "rotate-180" : ""}`} />
                </button>
                {open && (
                  <p className="px-5 pb-4 text-sm text-[#43566a] leading-relaxed">{item.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
