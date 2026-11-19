import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Clock, ExternalLink, Sparkles, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SiteFooter } from "@/components/marketing/site-footer";
import { blogPosts, getSiteUrl } from "@/lib/blog-posts";
import { getMarketingLinks } from "@/lib/marketing-links";

export async function generateMetadata(): Promise<Metadata> {
  const url = `${getSiteUrl()}/blog`;

  return {
    title: { absolute: "Creator Blog & Guides | ArtemisStudio" },
    description: "Insights, guides, and tutorials for AI video clipping, subtitle styling, and viral content production.",
    alternates: { canonical: url },
    openGraph: {
      title: "ArtemisStudio Blog & Engineering Guides",
      description: "Learn how to turn long videos into viral shorts with local AI, semantic B-roll, and smart audio ducking.",
      type: "website",
      url,
      siteName: "ArtemisStudio",
    },
  };
}

export default function BlogIndexPage() {
  const featuredPost = blogPosts[0];
  const guides = blogPosts.slice(1);
  const marketingProductLinks = getMarketingLinks("product");
  const marketingGuideLinks = getMarketingLinks("guide").filter((l) => !l.href.startsWith("/blog/"));

  return (
    <main className="min-h-screen bg-background text-foreground flex flex-col justify-between">
      {/* Navigation Header */}
      <header className="border-b bg-background/95 sticky top-0 z-40 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold shadow-sm">
              A
            </div>
            <span className="text-lg font-bold tracking-tight">ArtemisStudio</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/pricing">
              <Button variant="ghost" size="sm">Pricing</Button>
            </Link>
            <Link href="/sign-up">
              <Button size="sm" className="bg-primary hover:bg-primary/90 text-primary-foreground">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Header */}
      <section className="border-b bg-muted/20">
        <div className="mx-auto max-w-6xl px-6 py-16 md:py-20">
          <div className="mb-4 flex flex-wrap gap-2">
            <Badge variant="secondary" className="gap-1.5 px-3 py-1">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              Creator Guides & Tutorials
            </Badge>
          </div>
          <div className="max-w-3xl">
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
              Engineering Viral Video Content
            </h1>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
              Explore in-depth breakdowns on local GPU speech transcription, dynamic subtitle typography, 
              facial reframing, and automated social publishing workflows.
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Area */}
      <section className="mx-auto max-w-6xl px-6 py-12 md:py-16 w-full flex-1">
        {/* Featured Post Card */}
        {featuredPost && (
          <Link
            href={`/blog/${featuredPost.slug}`}
            className="group grid gap-8 rounded-2xl border bg-card/60 p-6 md:p-8 transition-all hover:border-primary/50 md:grid-cols-[1fr_0.5fr] shadow-sm"
          >
            <article>
              <div className="mb-4 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <Badge variant="outline">{featuredPost.category}</Badge>
                <span className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  {featuredPost.readingTime}
                </span>
                <span>•</span>
                <span>{featuredPost.publishedAt}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight group-hover:text-primary transition-colors">
                {featuredPost.title}
              </h2>
              <p className="mt-4 text-sm sm:text-base leading-relaxed text-muted-foreground">
                {featuredPost.description}
              </p>
              <div className="mt-6 flex items-center gap-2 text-sm font-semibold text-primary">
                Read Article
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </article>

            {featuredPost.image ? (
              <div className="overflow-hidden rounded-xl bg-muted/30">
                <Image
                  src={featuredPost.image.src}
                  alt={featuredPost.image.alt}
                  width={featuredPost.image.width}
                  height={featuredPost.image.height}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
            ) : (
              <div className="flex h-full min-h-[160px] items-center justify-center rounded-xl border border-dashed bg-muted/30 p-6 text-center">
                <BookOpen className="h-10 w-10 text-muted-foreground/60" />
              </div>
            )}
          </Link>
        )}

        {/* More Articles Grid */}
        {guides.length > 0 && (
          <div className="mt-14">
            <h2 className="text-2xl font-bold tracking-tight">Recent Articles & Deep Dives</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {guides.map((post) => (
                <Link
                  key={post.slug}
                  href={`/blog/${post.slug}`}
                  className="group flex flex-col justify-between rounded-xl border bg-card/60 p-6 transition-all hover:border-primary/40"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="font-semibold uppercase tracking-wider text-primary">
                        {post.category}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {post.readingTime}
                      </span>
                    </div>
                    <h3 className="mt-3 text-lg font-bold group-hover:text-primary transition-colors line-clamp-2">
                      {post.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground line-clamp-3">
                      {post.summary || post.description}
                    </p>
                  </div>
                  <div className="mt-6 flex items-center gap-1.5 text-xs font-semibold text-foreground group-hover:text-primary">
                    Read guide
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Product & Strategy Links */}
        <div className="mt-16 border-t pt-12">
          <h2 className="text-xl font-bold tracking-tight">Product Architecture & Tooling</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[...marketingProductLinks, ...marketingGuideLinks].map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-xl border bg-card/40 p-4 transition-all hover:border-primary/30"
              >
                <h3 className="text-sm font-semibold">{link.label}</h3>
                <p className="mt-1.5 text-xs text-muted-foreground line-clamp-2">
                  {link.description}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
