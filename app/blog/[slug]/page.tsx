import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CreatorGuideArticle } from "@/components/articles/creator-guide-article";
import { OpusClipComparisonArticle } from "@/components/articles/opusclip-comparison-article";
import { SelfHostingGuideArticle } from "@/components/articles/self-hosting-guide-article";
import { TikTokPublishingArticle } from "@/components/articles/tiktok-publishing-article";
import { ArticleShell, CodeBlock } from "@/components/articles/article-shell";
import { blogPosts, getBlogPost, getBlogPostMetadata } from "@/lib/blog-posts";
import { getCreatorGuide } from "@/lib/creator-guides";

interface BlogPostPageProps {
  params: Promise<{
    slug: string;
  }>;
}

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPost(slug);
  if (!post) return {};
  return getBlogPostMetadata(post);
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = getBlogPost(slug);

  if (!post) {
    notFound();
  }

  // Specialized interactive article layouts
  if (slug === "tiktok-publishing-is-live") {
    return <TikTokPublishingArticle post={post} />;
  }

  if (slug === "supoclip-vs-opusclip") {
    return <OpusClipComparisonArticle post={post} />;
  }

  if (slug === "self-host-supoclip-docker") {
    return <SelfHostingGuideArticle post={post} />;
  }

  const guide = getCreatorGuide(slug);
  if (guide) {
    return <CreatorGuideArticle guide={guide} />;
  }

  const toc: Array<[string, string]> = [
    ["overview", "Overview & Architecture"],
    ["hardware-setup", "Hardware Acceleration & Speech"],
    ["subtitles-and-broll", "Dynamic Subtitles & B-Roll"],
    ["conclusion", "Conclusion & Next Steps"],
  ];

  const faqs = [
    {
      question: "Can I run video clipping locally without cloud subscription fees?",
      answer:
        "Yes, ArtemisStudio executes Faster-Whisper, PyTorch GPU acceleration, and MediaPipe face tracking completely on your local machine.",
    },
    {
      question: "Does it support custom fonts and multi-track audio ducking?",
      answer:
        "Yes, the pipeline automatically burns ASS animated subtitles (Hormozi, Minimal, Cinema) and auto-ducks multi-track background music under vocals.",
    },
  ];

  return (
    <ArticleShell
      post={post}
      breadcrumb="Guide"
      toc={toc}
      faqs={faqs}
      cta={{
        title: "Start Clipping Your Videos Today",
        body: "Turn YouTube links or local MP4 files into viral vertical shorts with one click.",
        label: "Launch Studio",
        href: "/",
      }}
    >
      <div className="space-y-8">
        <section id="overview">
          <h2 className="text-2xl font-bold tracking-tight">Overview & Architecture</h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            {post.description}
          </p>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            Standard video editing often requires hours of tedious timeline scrubbing, transcribing spoken dialogue,
            manually framing speakers into 9:16 aspect ratios, and aligning subtitles word by word. ArtemisStudio
            automates this pipeline end-to-end with local AI models.
          </p>
        </section>

        <section id="hardware-setup">
          <h2 className="text-2xl font-bold tracking-tight">Hardware Acceleration & Speech</h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            By leveraging local hardware acceleration (NVIDIA NVENC, Intel QSV, or Apple Silicon VideoToolbox),
            transcription and rendering happen without uploading high-bandwidth raw files to remote cloud services:
          </p>
          <div className="mt-4">
            <CodeBlock label="Terminal Setup">
              {`# Clone and launch ArtemisStudio local environment
git clone https://github.com/ArtemisStudio/artemis-studio.git
cd artemis-studio
pip install -r requirements.txt
npm run dev --prefix web`}
            </CodeBlock>
          </div>
        </section>

        <section id="subtitles-and-broll">
          <h2 className="text-2xl font-bold tracking-tight">Dynamic Subtitles & B-Roll</h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            Captions are rendered with sub-second accuracy using word-level timestamps. Semantic B-roll search
            automatically extracts visual keywords from spoken phrases, querying contextual stock footage and overlays
            to maintain audience attention.
          </p>
        </section>

        <section id="conclusion">
          <h2 className="text-2xl font-bold tracking-tight">Conclusion & Next Steps</h2>
          <p className="mt-3 text-muted-foreground leading-relaxed">
            Whether publishing to YouTube Shorts, TikTok, or Instagram Reels, having a fast, reliable clipping
            pipeline allows you to focus on storytelling and content creation rather than technical video chores.
          </p>
        </section>
      </div>
    </ArticleShell>
  );
}
