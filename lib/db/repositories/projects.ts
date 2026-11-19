import { eq, desc, or } from "drizzle-orm";
import { db } from "../client";
import { ensureDatabase } from "../init";
import { projects, clips, queueJobs } from "../schema";

export interface ProjectData {
  id: string;
  userId?: string | null;
  title: string;
  source: string;
  sourcePath: string;
  videoType?: string;
  aspectRatio?: string;
  status?: string;
  duration?: number;
  progress?: number;
  progressMessage?: string;
  thumbnailUrl?: string | null;
  clipsCount?: number;
  metadataJson?: string | null;
}

export async function listAllProjects() {
  await ensureDatabase();
  return await db.select().from(projects).orderBy(desc(projects.createdAt));
}

export async function findProjectById(id: string) {
  await ensureDatabase();
  const rows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  return rows[0] || null;
}

export async function insertProject(data: ProjectData) {
  await ensureDatabase();
  const now = new Date().toISOString();
  await db.insert(projects).values({
    id: data.id,
    userId: data.userId || null,
    title: data.title,
    source: data.source,
    sourcePath: data.sourcePath,
    videoType: data.videoType || "talking_head",
    aspectRatio: data.aspectRatio || "9:16",
    status: data.status || "pending",
    duration: data.duration || 0,
    progress: data.progress || 0,
    progressMessage: data.progressMessage || "",
    thumbnailUrl: data.thumbnailUrl || null,
    clipsCount: data.clipsCount || 0,
    metadataJson: data.metadataJson || null,
    createdAt: now,
    updatedAt: now,
  });
  return await findProjectById(data.id);
}

export async function updateProjectRecord(id: string, updates: Partial<ProjectData>) {
  await ensureDatabase();
  const updatePayload: Record<string, any> = {
    ...updates,
    updatedAt: new Date().toISOString(),
  };
  await db.update(projects).set(updatePayload).where(eq(projects.id, id));
  return await findProjectById(id);
}

export async function removeProject(id: string) {
  await ensureDatabase();
  await db.delete(clips).where(eq(clips.projectId, id));
  await db.delete(queueJobs).where(or(eq(queueJobs.projectId, id), eq(queueJobs.id, id), eq(queueJobs.id, `job_${id}`)));
  await db.delete(projects).where(eq(projects.id, id));
  return true;
}

export async function listAllClips(projectId?: string) {
  await ensureDatabase();
  if (projectId) {
    return await db.select().from(clips).where(eq(clips.projectId, projectId)).orderBy(desc(clips.viralityScore));
  }
  return await db.select().from(clips).orderBy(desc(clips.createdAt));
}

export async function findClipById(id: string) {
  await ensureDatabase();
  const rows = await db.select().from(clips).where(eq(clips.id, id)).limit(1);
  return rows[0] || null;
}

export async function insertClip(data: {
  id: string;
  projectId: string;
  filename: string;
  path: string;
  duration: number;
  viralityScore?: number;
  hookTitle: string;
  transcript?: string;
  wordsJson?: string;
  viralRationaleJson?: string;
  thumbnailUrl?: string;
  aspectRatio?: string;
}) {
  await ensureDatabase();
  const now = new Date().toISOString();
  await db.insert(clips).values({
    id: data.id,
    projectId: data.projectId,
    filename: data.filename,
    path: data.path,
    duration: data.duration,
    viralityScore: data.viralityScore || 85,
    hookTitle: data.hookTitle,
    transcript: data.transcript || "",
    wordsJson: data.wordsJson || null,
    viralRationaleJson: data.viralRationaleJson || null,
    thumbnailUrl: data.thumbnailUrl || null,
    aspectRatio: data.aspectRatio || "9:16",
    createdAt: now,
  });
  return await findClipById(data.id);
}
