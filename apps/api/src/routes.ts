import { FastifyInstance } from 'fastify';
import { prisma } from '@clipforge/database';
import { Queue } from 'bullmq';
import youtubedl from 'youtube-dl-exec';
import Redis from 'ioredis';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { parseYouTubeVttWords, createYtThrottle } from '@clipforge/shared';
import { authenticate, sseAuthenticate, getUserId, loadOwnedClip, requireAdmin } from './guards';
import { isAllowedSourceUrl, normalizeClipCount, normalizeTargetDuration } from './validation';

const execFileAsync = promisify(execFile);
const throttledYtdl = createYtThrottle(youtubedl, 3000);
const ALLOWED_LAYOUTS = new Set(['fit_blur', 'crop_blur', 'split', 'gameplay', 'face', 'auto']);

const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
const connection = new Redis(redisUrl, { maxRetriesPerRequest: null });

const projectQueue = new Queue('projectQueue', { connection });
const renderQueue = new Queue('renderQueue', { connection });

const rendersDir = process.env.RENDERS_DIR || path.join(__dirname, '../public/renders');
const workerDir = process.env.WORKER_DIR || path.join(__dirname, '../../worker');
const webRendersDir = path.resolve(__dirname, '../../web/public/renders');
const UPLOAD_QUOTA_BYTES = Number(process.env.UPLOAD_QUOTA_BYTES || 2 * 1024 * 1024 * 1024);
const retranscribeCooldown = new Map<string, number>();

// Hapus permanen semua salinan video klip: lokal (api + web renders) dan cloud S3/R2 bila ada.
async function deleteClipAssets(clip: { id: string; title: string; renderedFileKey?: string | null }): Promise<void> {
  const safeTitle = clip.title.replace(/[^a-zA-Z0-9 ]/g, '').trim() || clip.id;
  const names = new Set<string>([`${safeTitle}.mp4`]);
  const base = clip.renderedFileKey?.split('/').pop();
  if (base) names.add(decodeURIComponent(base));

  for (const filename of names) {
    for (const dir of [rendersDir, webRendersDir]) {
      const filePath = path.join(dir, filename);
      try {
        if (fs.existsSync(filePath)) fs.rmSync(filePath, { force: true });
      } catch {}
    }
  }

  if (clip.renderedFileKey?.startsWith('http') && process.env.S3_BUCKET_NAME) {
    const key = clip.renderedFileKey.split('/renders/')[1];
    if (key) {
      try {
        const s3 = new S3Client({
          region: process.env.S3_REGION || 'auto',
          ...(process.env.S3_ENDPOINT ? { endpoint: process.env.S3_ENDPOINT } : {}),
          credentials: {
            accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
            secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
          },
        });
        await s3.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: `renders/${key}` }));
      } catch (e: any) {
        console.warn('[Delete] Gagal hapus file cloud:', e.message);
      }
    }
  }
}

export default async function routes(server: FastifyInstance) {
  // Upload video source (raw octet-stream body, no multipart dependency needed)
  server.post('/upload', { preHandler: [authenticate], bodyLimit: 500 * 1024 * 1024 }, async (request, reply) => {
    const userId = getUserId(request);
    const uploadsDir = path.join(__dirname, '../uploads');
    if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

    const contentLength = Number(request.headers['content-length'] || 0);
    const usedBytes = fs.readdirSync(uploadsDir)
      .filter((name) => name.endsWith(`_${userId.slice(0, 8)}.mp4`))
      .reduce((total, name) => {
        try { return total + fs.statSync(path.join(uploadsDir, name)).size; } catch { return total; }
      }, 0);
    if (usedBytes + (Number.isFinite(contentLength) ? contentLength : 0) > UPLOAD_QUOTA_BYTES) {
      return reply.code(413).send({ error: 'Kuota upload habis. Hapus proyek lama atau hubungi admin.' });
    }
    // Jaga sisa disk VPS: tolak upload kalau ruang bebas < 512 MB setelah upload.
    try {
      const fsStat = fs.statfsSync(uploadsDir);
      const freeBytes = fsStat.bavail * fsStat.bsize;
      if (freeBytes - (Number.isFinite(contentLength) ? contentLength : 0) < 512 * 1024 * 1024) {
        return reply.code(507).send({ error: 'Penyimpanan server hampir penuh. Coba lagi nanti atau hubungi admin.' });
      }
    } catch {}

    const fileKey = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}_${userId.slice(0, 8)}.mp4`;
    const dest = path.join(uploadsDir, fileKey);

    let receivedBytes = 0;
    const maxAllowedForUser = Math.max(0, UPLOAD_QUOTA_BYTES - usedBytes);
    try {
      await new Promise<void>((resolve, reject) => {
        const ws = fs.createWriteStream(dest);
        let settled = false;
        const fail = (err: Error) => {
          if (settled) return;
          settled = true;
          request.raw.unpipe(ws);
          ws.destroy();
          reject(err);
        };
        request.raw.on('data', (chunk: Buffer) => {
          receivedBytes += chunk.length;
          if (receivedBytes > maxAllowedForUser) {
            const quotaErr: any = new Error('Kuota upload habis. Hapus proyek lama atau hubungi admin.');
            quotaErr.statusCode = 413;
            fail(quotaErr);
          }
        });
        request.raw.on('aborted', () => fail(new Error('Upload dibatalkan')));
        request.raw.on('error', fail);
        ws.on('error', fail);
        ws.on('finish', () => {
          if (!settled) { settled = true; resolve(); }
        });
        request.raw.pipe(ws);
      });
    } catch (err: any) {
      try { if (fs.existsSync(dest)) fs.unlinkSync(dest); } catch {}
      if (err?.statusCode === 413) {
        return reply.code(413).send({ error: err.message });
      }
      return reply.code(400).send({ error: err?.message || 'Gagal mengunggah file' });
    }

    const size = fs.statSync(dest).size;
    return { fileKey, size };
  });

  server.get('/projects', { preHandler: [authenticate] }, async (request, reply) => {
    const userId = getUserId(request);

    const projects = await prisma.project.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { clips: true }
        },
        clips: {
          select: { renderStatus: true }
        }
      }
    });
    return projects;
  });

  server.post('/projects', { preHandler: [authenticate] }, async (request, reply) => {
    const { title, sourceUrl, sourceType, sourceFileKey, layoutMode, aspectRatio, clipCount, targetDuration, language, searchQuery, aiProvider, aiModel } = request.body as any;

    const targetUserId = getUserId(request);
    const normalizedSourceType = sourceType === 'UPLOAD' ? 'UPLOAD' : 'URL';
    const normalizedSourceUrl = typeof sourceUrl === 'string' ? sourceUrl.trim() : '';
    const normalizedLanguage = language === 'en' ? 'en' : 'id';

    if (normalizedSourceType === 'URL' && !isAllowedSourceUrl(normalizedSourceUrl)) {
      return reply.code(400).send({ error: 'URL sumber harus https dan berasal dari YouTube/TikTok/Instagram/Facebook/X.' });
    }

    // Validasi sourceFileKey (fail-fast sebelum potong kredit): hanya nama file
    // yang dibuat endpoint /upload (server-generated), tanpa path/traversal.
    let validatedFileKey: string | null = null;
    if (sourceFileKey) {
      const key = String(sourceFileKey);
      const isSafeKey = /^[\w][\w.-]{0,120}\.(mp4|mov|mkv|webm|avi|m4v)$/i.test(key) && path.basename(key) === key;
      const uploadsDir = path.resolve(__dirname, '../uploads');
      const fileExists = isSafeKey && fs.existsSync(path.join(uploadsDir, key));
      if (!fileExists) {
        return reply.code(400).send({ error: 'sourceFileKey tidak valid atau file upload tidak ditemukan' });
      }
      validatedFileKey = key;
    }

    if (sourceType === 'UPLOAD' && !validatedFileKey) {
      return reply.code(400).send({ error: 'Upload diperlukan untuk sourceType UPLOAD' });
    }

    // Atomic: potong kredit + buat project dalam satu transaksi DB —
    // jika create gagal, kredit tidak hilang.
    const txResult = await prisma.$transaction(async (tx) => {
      // Satu subscription per user (userId unique). Guard credits>=1 tetap
      // dipakai saat decrement agar dua project paralel tidak membuat saldo negatif.
      const sub = await tx.subscription.findUnique({ where: { userId: targetUserId } });
      if (!sub || sub.credits < 1) return { noCredit: true as const };
      const deducted = await tx.subscription.updateMany({
        where: { id: sub.id, credits: { gte: 1 } },
        data: { credits: { decrement: 1 } }
      });

      if (deducted.count === 0) return { noCredit: true as const };

      const project = await tx.project.create({
        data: {
          userId: targetUserId,
          title: title || 'New Video Project',
          sourceType: normalizedSourceType,
          sourceUrl: normalizedSourceType === 'URL' ? normalizedSourceUrl : null,
          sourceFileKey: validatedFileKey,
          language: normalizedLanguage,
          layoutMode: layoutMode || 'crop_blur',
          aspectRatio: ['9:16', '1:1', '4:5'].includes(aspectRatio) ? aspectRatio : '9:16',
          clipCount: normalizeClipCount(clipCount),
          targetDuration: normalizeTargetDuration(targetDuration),
          searchQuery: typeof searchQuery === 'string' ? searchQuery.slice(0, 200) : null,
          aiProvider: aiProvider || null,
          aiModel: aiModel || null,
          status: 'QUEUED',
        }
      });

      return { noCredit: false as const, project };
    });

    if (txResult.noCredit) {
      const owner = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { emailVerifiedAt: true }
      });
      if (owner && !owner.emailVerifiedAt) {
        return reply.code(402).send({
          error: 'Verifikasi email kamu untuk mengaktifkan 2 kredit gratis.',
          needsEmailVerification: true
        });
      }
      return reply.code(402).send({
        error: 'Kredit Anda telah habis (0 Kredit). Silakan lakukan Top-Up atau beli paket di menu Langganan & Tagihan.'
      });
    }

    const project = txResult.project;

    // Add job to BullMQ queue (jobId dedup: job sama tidak ditambahkan dua kali)
    await projectQueue.add('processProject', { projectId: project.id }, {
      jobId: `processProject-${project.id}`,
      removeOnComplete: true,
      removeOnFail: true
    });

    return { projectId: project.id };
  });

  server.delete('/projects/:id', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = getUserId(request);
    const project = await prisma.project.findUnique({
      where: { id },
      include: { clips: true },
    });
    if (!project) return reply.code(404).send({ error: 'Project not found' });
    if (project.userId !== userId) return reply.code(403).send({ error: 'Akses ditolak' });

    const activeStatuses = ['DOWNLOADING', 'EXTRACTING_AUDIO', 'TRANSCRIBING', 'ANALYZING', 'GENERATING_CLIPS'];
    if (activeStatuses.includes(project.status)) {
      return reply.code(409).send({ error: 'Proyek sedang diproses, tunggu selesai sebelum menghapus.' });
    }

    for (const clip of project.clips) {
      await deleteClipAssets(clip);
    }

    if (project.sourceFileKey) {
      const stillUsed = await prisma.project.count({
        where: { sourceFileKey: project.sourceFileKey, id: { not: id } },
      });
      if (stillUsed === 0) {
        const uploadFile = path.join(path.resolve(__dirname, '../uploads'), path.basename(project.sourceFileKey));
        try { if (fs.existsSync(uploadFile)) fs.rmSync(uploadFile, { force: true }); } catch {}
      }
    }

    if (fs.existsSync(workerDir)) {
      try {
        for (const f of fs.readdirSync(workerDir)) {
          if (f.startsWith(`transcript_${id}_`) || f === `temp_${id}.mp4`) {
            try { fs.rmSync(path.join(workerDir, f), { force: true }); } catch {}
          }
        }
      } catch {}
    }

    await prisma.project.delete({ where: { id } });
    return { success: true };
  });

  server.get('/projects/:id/progress', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as any;
    const userId = getUserId(request);
    const project = await prisma.project.findUnique({
      where: { id },
      select: { userId: true, status: true, progress: true, currentStage: true, errorMessage: true, sourceUrl: true, clips: true }
    });

    if (!project) {
      return reply.code(404).send({ error: 'Project not found' });
    }
    if (project.userId !== userId) {
      return reply.code(403).send({ error: 'Akses ditolak' });
    }

    const { userId: _ownerId, ...safeProject } = project;
    return safeProject;
  });

  server.get('/projects/:id/stream', { preHandler: [sseAuthenticate] }, async (request, reply) => {
    const { id } = request.params as any;
    const userId = getUserId(request);

    const owner = await prisma.project.findUnique({
      where: { id },
      select: { userId: true }
    });
    if (!owner) {
      return reply.code(404).send({ error: 'Project not found' });
    }
    if (owner.userId !== userId) {
      return reply.code(403).send({ error: 'Akses ditolak' });
    }
    
    reply.raw.setHeader('Content-Type', 'text/event-stream');
    reply.raw.setHeader('Cache-Control', 'no-cache');
    reply.raw.setHeader('Connection', 'keep-alive');

    let elapsed=0;
    const interval = setInterval(async () => {
      elapsed+=2000;
      if (elapsed>300000) { clearInterval(interval); try{ reply.raw.end(); }catch(e){} return; }
      try {
        const project = await prisma.project.findUnique({
          where: { id },
          select: { status: true, progress: true, currentStage: true, errorMessage: true, sourceUrl: true, clips: true }
        });
        if (project) {
          reply.raw.write(`data: ${JSON.stringify(project)}\n\n`);
          if (project.status === 'READY' || project.status === 'FAILED' || project.status === 'CANCELLED') {
            // Keep SSE alive if any clips are still rendering
            const hasActiveClips = project.clips?.some(
              (c: any) => c.renderStatus === 'QUEUED' || c.renderStatus === 'RENDERING'
            );
            if (!hasActiveClips) {
              clearInterval(interval);
              reply.raw.end();
            }
          }
        }
      } catch (e) { /* ignore SSE poll errors */ }
    }, 2000);

    request.raw.on('close', () => {
      clearInterval(interval);
    });
  });

  server.put('/clips/:id', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as any;
    const userId = getUserId(request);
    const { title, hook, startTime, endTime, caption, subtitleStyle, subtitleOffset, captionPresetId, captionSettings, layoutMode } = request.body as any;

    const owned = await loadOwnedClip(id, userId);
    if (!owned) return reply.code(404).send({ error: 'Clip not found' });

    if (title !== undefined && (typeof title !== 'string' || title.length > 200)) {
      return reply.code(400).send({ error: 'title tidak valid' });
    }
    if (hook !== undefined && (typeof hook !== 'string' || hook.length > 1000)) {
      return reply.code(400).send({ error: 'hook tidak valid' });
    }
    if (caption !== undefined && (typeof caption !== 'string' || caption.length > 20000)) {
      return reply.code(400).send({ error: 'caption tidak valid' });
    }
    if (layoutMode !== undefined && layoutMode !== null && !ALLOWED_LAYOUTS.has(String(layoutMode))) {
      return reply.code(400).send({ error: 'layoutMode tidak valid' });
    }

    const s = parseFloat(startTime), e = parseFloat(endTime);
    if (startTime !== undefined && (isNaN(s) || s < 0)) return reply.code(400).send({error:'startTime tidak valid'});
    if (endTime !== undefined && (isNaN(e) || e < 0)) return reply.code(400).send({error:'endTime tidak valid'});
    const effectiveStart = startTime !== undefined ? s : owned.startTime;
    const effectiveEnd = endTime !== undefined ? e : owned.endTime;
    if (effectiveEnd <= effectiveStart) return reply.code(400).send({error:'endTime harus > startTime'});
    if (effectiveEnd - effectiveStart > 600) return reply.code(400).send({error:'Durasi clip maksimal 10 menit'});

    let parsedOffset: number | undefined;
    if (subtitleOffset !== undefined && subtitleOffset !== null) {
      const off = Number(subtitleOffset);
      if (!Number.isFinite(off) || off < -5 || off > 5) {
        return reply.code(400).send({ error: 'subtitleOffset tidak valid (-5 s/d 5 detik)' });
      }
      parsedOffset = off;
    }

    const trimmed =
      (startTime !== undefined && Math.abs(s - owned.startTime) > 0.01) ||
      (endTime !== undefined && Math.abs(e - owned.endTime) > 0.01);

    const clip = await prisma.clip.update({
      where: { id },
      data: {
        title: title !== undefined ? title.trim() : undefined,
        hook,
        startTime: startTime !== undefined ? s : undefined,
        endTime: endTime !== undefined ? e : undefined,
        caption,
        subtitleStyle,
        subtitleOffset: parsedOffset,
        captionPresetId,
        captionSettings: captionSettings ? JSON.stringify(captionSettings) : undefined,
        layoutMode
      }
    });

    // Jika rentang waktu klip digeser, hapus cache Whisper lama agar render berikutnya transkrip ulang segmen baru.
    if (trimmed) {
      const whisperFile = path.join(rendersDir, `whisper_${id}.json`);
      try { if (fs.existsSync(whisperFile)) fs.unlinkSync(whisperFile); } catch {}
    }

    return clip;
  });

  server.get('/clips/:id/words', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as any;
    const userId = getUserId(request);
    const clip = await loadOwnedClip(id, userId);
    if (!clip) return reply.code(404).send({ error: 'Clip not found' });

    // 1. Check if custom edited/whisper JSON file exists first
    const whisperFile = path.join(rendersDir, `whisper_${id}.json`);
    if (fs.existsSync(whisperFile)) {
      try {
        const whisperWords = JSON.parse(fs.readFileSync(whisperFile, 'utf-8'));
        if (Array.isArray(whisperWords) && whisperWords.length > 0) {
          return whisperWords;
        }
      } catch (e) {}
    }

    // 2. Fallback to VTT file (dinormalisasi ke relatif klip 0..durasi agar konsisten dengan whisper JSON)
    if (!fs.existsSync(workerDir)) return [];

    const files = fs.readdirSync(workerDir);
    let subFile = files.find((f: string) => f.startsWith(`transcript_${clip.projectId}_`) && f.endsWith('.id.vtt'));
    if (!subFile) subFile = files.find((f: string) => f.startsWith(`transcript_${clip.projectId}_`) && f.endsWith('.vtt'));
    
    if (!subFile) return [];

    const vttContent = fs.readFileSync(path.join(workerDir, subFile), 'utf-8');
    const allWords = parseYouTubeVttWords(vttContent);
    const clipDuration = Math.max(0.1, clip.endTime - clip.startTime);
    const clipWords = allWords
      .filter((w: any) => w.end >= clip.startTime - 0.5 && w.start <= clip.endTime + 0.5)
      .map((w: any) => {
        const relStart = Math.max(0, Number((w.start - clip.startTime).toFixed(3)));
        const relEnd = Math.min(clipDuration, Math.max(relStart + 0.05, Number((w.end - clip.startTime).toFixed(3))));
        return { text: w.text, start: relStart, end: relEnd };
      });

    return clipWords;
  });

  server.put('/clips/:id/words', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as any;
    const userId = getUserId(request);
    const { words } = request.body as { words: any[] };

    if (!Array.isArray(words)) {
      return reply.code(400).send({ error: 'Words must be an array' });
    }
    if (words.length > 5000) return reply.code(400).send({error:'Words terlalu banyak (max 5000)'});
    for (const w of words) { if (!w || typeof w.text !== 'string' || typeof w.start !== 'number' || typeof w.end !== 'number' || isNaN(w.start) || isNaN(w.end) || w.start < 0 || w.end <= w.start) return reply.code(400).send({error:'Word tidak valid'}); }

    const owned = await loadOwnedClip(id, userId);
    if (!owned) return reply.code(404).send({ error: 'Clip not found' });

    const fs = require('fs');
    const path = require('path');
    if (!fs.existsSync(rendersDir)) {
      fs.mkdirSync(rendersDir, { recursive: true });
    }

    const whisperFile = path.join(rendersDir, `whisper_${id}.json`);
    fs.writeFileSync(whisperFile, JSON.stringify(words, null, 2), 'utf-8');

    // Also update caption summary in database
    const newCaptionText = words.map(w => w.text).join(' ');
    await prisma.clip.update({
      where: { id },
      data: { caption: newCaptionText }
    });

    return { success: true, count: words.length };
  });

  server.post('/clips/:id/render', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as any;
    const userId = getUserId(request);
    const owned = await loadOwnedClip(id, userId);
    if (!owned) return reply.code(404).send({ error: 'Clip not found' });

    const clip = await prisma.clip.update({
      where: { id },
      data: { renderStatus: 'QUEUED', lockedAt: null }
    });

    await renderQueue.add('renderClip', { clipId: clip.id }, {
      jobId: `renderClip-${clip.id}`,
      removeOnComplete: true,
      removeOnFail: true
    });

    return clip;
  });

  server.get('/clips/library', { preHandler: [authenticate] }, async (request, reply) => {
    const userId = getUserId(request);

    const clips = await prisma.clip.findMany({
      where: { 
        renderStatus: 'READY',
        project: { userId }
      },
      include: { project: true },
      orderBy: { createdAt: 'desc' }
    });
    return clips;
  });

  server.delete('/clips/:id', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as any;
    const userId = getUserId(request);
    try {
      const owned = await loadOwnedClip(id, userId);
      if (!owned) return reply.code(404).send({ error: 'Clip not found' });
      const clip = owned;

      await deleteClipAssets(clip);
      await prisma.clip.delete({ where: { id } });
      return { success: true };
    } catch (error) {
      reply.status(500).send({ error: 'Failed to delete clip' });
    }
  });

  server.post('/clips/batch-delete', { preHandler: [authenticate] }, async (request, reply) => {
    const { clipIds } = request.body as any;
    const userId = getUserId(request);
    if (!Array.isArray(clipIds) || clipIds.length === 0) {
      return reply.code(400).send({ error: 'No clip IDs provided' });
    }

    try {
      // Verify all clips belong to user
      const ownedClips = await prisma.clip.findMany({
        where: { id: { in: clipIds } },
        include: { project: { select: { userId: true } } },
      });
      if (ownedClips.length !== clipIds.length || ownedClips.some(c => c.project.userId !== userId)) {
        return reply.code(403).send({ error: 'Akses ditolak' });
      }

      for (const clip of ownedClips) {
        await deleteClipAssets(clip);
      }
      await prisma.clip.deleteMany({
        where: { id: { in: clipIds } }
      });

      return { success: true, count: clipIds.length };
    } catch (error) {
      reply.status(500).send({ error: 'Failed to batch delete clips' });
    }
  });

  // Preset Caption per-user (brand preset) — dipakai worker sebagai layer default
  server.get('/settings/caption', { preHandler: [authenticate] }, async (request, reply) => {
    const userId = getUserId(request);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { defaultCaptionStyle: true } });
    let preset: any = null;
    try { preset = user?.defaultCaptionStyle ? JSON.parse(user.defaultCaptionStyle) : null; } catch (e) { preset = null; }
    return { preset };
  });

  server.put('/settings/caption', { preHandler: [authenticate] }, async (request, reply) => {
    const userId = getUserId(request);
    const body = (request.body || {}) as Record<string, any>;
    const preset: Record<string, any> = {};
    if (typeof body.fontName === 'string') preset.fontName = body.fontName.slice(0, 60);
    if (body.fontSize !== undefined) preset.fontSize = Math.min(Math.max(Number(body.fontSize) || 48, 12), 120);
    for (const k of ['textColor', 'activeWordColor', 'strokeColor'] as const) {
      if (typeof body[k] === 'string') preset[k] = body[k].slice(0, 20);
    }
    if (body.strokeWidth !== undefined) { const sw = Number(body.strokeWidth); preset.strokeWidth = Math.min(Math.max(Number.isFinite(sw) ? sw : 4, 0), 12); }
    if (['top', 'center', 'bottom'].includes(body.position)) preset.position = body.position;
    if (body.marginBottom !== undefined) { const mb = Number(body.marginBottom); preset.marginBottom = Math.min(Math.max(Number.isFinite(mb) ? mb : 150, 0), 600); }
    if (typeof body.backgroundColor === 'string') preset.backgroundColor = body.backgroundColor.slice(0, 40);
    await prisma.user.update({ where: { id: userId }, data: { defaultCaptionStyle: JSON.stringify(preset) } });
    return { success: true, preset };
  });

  server.get('/settings/ai', { preHandler: [authenticate] }, async () => {
    const fs = require('fs');
    const path = require('path');
    const configPath = path.resolve(__dirname, '../../../ai-config.json');

    let config: any = null;
    if (fs.existsSync(configPath)) {
      try { config = JSON.parse(fs.readFileSync(configPath, 'utf-8')); } catch (e) {}
    }

    // Key server selalu dari env — tidak pernah dikembalikan/ditampilkan ke website
    const envBase = process.env.AI_BASE_URL || process.env.B_AI_BASE_URL || '';
    const envKey = process.env.AI_API_KEY || process.env.B_AI_API_KEY || process.env.BAI_API_KEY;
    const serverKey = !!(envKey || process.env.OPENAI_API_KEY || process.env.GEMINI_API_KEY);
    const envManaged = !!(envBase && envKey);

    return {
      provider: envManaged ? 'b-ai' : (config?.provider || 'b-ai'),
      // baseUrl HANYA dari env — baseUrl dari user tidak pernah dipakai server
      // (mencegah SSRF/kebocoran API key server ke URL arbitrer).
      baseUrl: envBase,
      apiKey: '',
      apiKeySet: serverKey,
      model: envManaged ? (process.env.AI_MODEL || '') : (process.env.AI_MODEL || process.env.B_AI_MODEL || config?.model || ''),
      systemMessage: config?.systemMessage || ''
    };
  });

  server.post('/settings/ai', { preHandler: [authenticate, requireAdmin] }, async (request, reply) => {
    const { provider, model, systemMessage } = request.body as any;
    const userId = getUserId(request);

    const fs = require('fs');
    const path = require('path');
    const configPath = path.resolve(__dirname, '../../../ai-config.json');

    let existing: any = {};
    if (fs.existsSync(configPath)) {
      try { existing = JSON.parse(fs.readFileSync(configPath, 'utf-8')); } catch (e) {}
    }

    // apiKey TIDAK diterima dari client — key selalu dari env server (B_AI_*)
    // baseUrl TIDAK disimpan — server selalu pakai env (anti SSRF/key exfil)
    const config = {
      provider: provider || existing.provider || 'b-ai',
      model: model || existing.model || '',
      systemMessage: systemMessage !== undefined ? systemMessage : (existing.systemMessage || '')
    };

    fs.writeFileSync(configPath, JSON.stringify(config, null, 2));

    // Worker membaca ai-config_<userId>.json, jadi simpan salinan untuk admin yang menyimpan.
    const userConfigPath = path.resolve(__dirname, `../../../ai-config_${userId}.json`);
    fs.writeFileSync(userConfigPath, JSON.stringify(config, null, 2));

    return { success: true };
  });

  server.post('/settings/ai/models', { preHandler: [authenticate] }, async (request, reply) => {
    const { provider } = request.body as any;
    // baseUrl dari body diabaikan sepenuhnya (anti SSRF) — server key/base
    // selalu dari env.
    const envBase = process.env.AI_BASE_URL || process.env.B_AI_BASE_URL || undefined;

    // b-ai pakai model server dari env (BangunWeb); fallback daftar lama.
    if (provider === 'b-ai') {
      const envModel = process.env.AI_MODEL || process.env.B_AI_MODEL;
      const defaults = ['deepseek-v4-flash', 'qwen3.8-flash', 'hy3', 'glm-5.3-flash'];
      return { models: envModel ? [envModel, ...defaults.filter((m) => m !== envModel)] : defaults };
    }

    // Untuk provider lain, pakai server key dari env
    const envKey = process.env.AI_API_KEY || process.env.B_AI_API_KEY || process.env.BAI_API_KEY || process.env.OPENAI_API_KEY;
    const apiKey = envKey;

    if (!apiKey && provider !== 'google-gemini') return { models: [] };

    if (provider === 'openai' || provider === 'groq' || provider === 'custom') {
      try {
        const { OpenAI } = require('openai');
        const openai = new OpenAI({ apiKey: apiKey, baseURL: envBase });
        const res = await openai.models.list();
        return { models: res.data.map((m: any) => m.id) };
      } catch (e: any) {
        return reply.code(500).send({ error: e.message });
      }
    } else if (provider === 'google-gemini') {
      return { models: ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.5-pro'] };
    }
    
    return { models: [] };
  });

  // Re-transcribe a clip using local Whisper for accurate subtitles
  server.post('/clips/:id/retranscribe', { preHandler: [authenticate] }, async (request, reply) => {
    const { id } = request.params as any;
    const userId = getUserId(request);
    const clip = await loadOwnedClip(id, userId);
    if (!clip) return reply.code(404).send({ error: 'Clip not found' });

    const now = Date.now();
    if (retranscribeCooldown.size > 500) {
      for (const [k, ts] of retranscribeCooldown) {
        if (now - ts >= 60_000) retranscribeCooldown.delete(k);
      }
    }
    const lastRun = retranscribeCooldown.get(userId) || 0;
    if (now - lastRun < 60_000) {
      return reply.code(429).send({ error: 'Tunggu 60 detik sebelum transkripsi ulang lagi.' });
    }
    retranscribeCooldown.set(userId, now);

    const audioPath = path.join(__dirname, `../temp_whisper_${id}.wav`);
    const tempDlPath = path.join(__dirname, `../temp_dl_whisper_${id}.mp4`);
    try {
      // Normalize timestamps (ms -> seconds if needed)
      let startSec = clip.startTime;
      let endSec = clip.endTime;
      const clipDuration = endSec - startSec;
      if ((startSec > 10000 && clipDuration < 600) || startSec > 100000) {
        startSec = startSec / 1000;
        endSec = endSec / 1000;
      }

      const ffmpegStatic = require('ffmpeg-static');
      const ffmpegBin = process.env.FFMPEG_PATH && fs.existsSync(process.env.FFMPEG_PATH)
        ? process.env.FFMPEG_PATH
        : fs.existsSync('/usr/bin/ffmpeg')
          ? '/usr/bin/ffmpeg'
          : (ffmpegStatic && fs.existsSync(ffmpegStatic))
            ? ffmpegStatic
            : 'ffmpeg';

      // Selalu pakai segmen sumber asli (bukan renderedPath yang sudah ditempeli Hook Intro TTS).
      let sourceFile = '';
      let sliceArgs: string[] = [];
      const tempFiles = fs.existsSync(workerDir)
        ? fs.readdirSync(workerDir).filter((f: string) => f.startsWith(`temp_${id}`) && f.endsWith('.mp4'))
        : [];
      const uploadPath = clip.project.sourceType === 'UPLOAD' && clip.project.sourceFileKey
        ? path.join(path.resolve(__dirname, '../uploads'), path.basename(clip.project.sourceFileKey))
        : '';

      if (tempFiles.length > 0) {
        sourceFile = path.join(workerDir, tempFiles[0]);
      } else if (uploadPath && fs.existsSync(uploadPath)) {
        sourceFile = uploadPath;
        sliceArgs = ['-ss', String(startSec), '-t', String(Math.max(1, endSec - startSec))];
      } else if (clip.project.sourceUrl) {
        const cookiesPath = path.join(workerDir, 'cookies.txt');
        const options: any = {
          downloadSections: `*${startSec}-${endSec}`,
          output: tempDlPath,
          format: 'bestaudio/best',
          ffmpegLocation: ffmpegBin,
          forceIpv4: true,
          jsRuntimes: 'bun,node',
          extractorArgs: 'youtube:player_client=web_embedded,android',
          impersonate: 'chrome',
          remoteComponents: 'ejs:github',
          noCheckCertificates: true,
          extractorRetries: 3,
          noWarnings: true,
        };
        if (fs.existsSync(cookiesPath)) {
          options.cookies = cookiesPath;
        }
        await throttledYtdl(clip.project.sourceUrl, options);
        sourceFile = tempDlPath;
      } else {
        return reply.code(400).send({ error: 'Sumber video tidak ditemukan untuk transkripsi ulang.' });
      }

      try {
        await execFileAsync(
          ffmpegBin,
          ['-y', ...sliceArgs, '-i', sourceFile, '-vn', '-acodec', 'pcm_s16le', '-ar', '16000', '-ac', '1', audioPath],
          { timeout: 60000, windowsHide: true }
        );
      } catch (e: any) {
        return reply.code(500).send({ error: 'Gagal mengekstrak audio: ' + e.message });
      } finally {
        if (fs.existsSync(tempDlPath)) fs.unlinkSync(tempDlPath);
      }

      const scriptPath = path.join(__dirname, 'whisper_transcribe.py');
      const pythonBin = process.env.PYTHON_PATH && fs.existsSync(process.env.PYTHON_PATH)
        ? process.env.PYTHON_PATH
        : 'python';
      const lang = clip.project.language || 'id';
      let whisperResult = '';
      try {
        const env = { ...process.env };
        if (ffmpegBin !== 'ffmpeg') {
          env.PATH = `${path.dirname(ffmpegBin)}${path.delimiter}${env.PATH}`;
        }

        const { stdout } = await execFileAsync(
          pythonBin,
          [scriptPath, audioPath, lang],
          { timeout: 300000, encoding: 'utf-8', maxBuffer: 1024 * 1024 * 10, env, windowsHide: true }
        );
        whisperResult = stdout;
      } catch (e: any) {
        let details = e.message;
        if (e.stdout) details += `\nSTDOUT: ${e.stdout}`;
        if (e.stderr) details += `\nSTDERR: ${e.stderr}`;
        console.error('Whisper exec error:', details);

        return reply.code(500).send({
          error: 'Transkripsi Whisper gagal: ' + details
        });
      } finally {
        if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath);
      }

      // Parse result
      let parsed: any = {};
      try {
        parsed = JSON.parse(whisperResult.trim());
      } catch (e) {
        return reply.code(500).send({ error: 'Gagal membaca output Whisper', raw: whisperResult });
      }

      if (parsed.error) {
        return reply.code(500).send({ error: 'Error Whisper: ' + parsed.error });
      }

      const newCaption = parsed.text || '';

      // Save whisper words to a file so worker can use them
      if (parsed.words && parsed.words.length > 0) {
        const wordsPath = path.join(rendersDir, `whisper_${id}.json`);
        if (!fs.existsSync(path.dirname(wordsPath))) {
          fs.mkdirSync(path.dirname(wordsPath), { recursive: true });
        }
        fs.writeFileSync(wordsPath, JSON.stringify(parsed.words));
      }

      // Update clip caption in database
      await prisma.clip.update({
        where: { id },
        data: { caption: newCaption.trim() }
      });

      return { 
        success: true, 
        caption: newCaption.trim(),
        words: parsed.words || [],
        message: 'Caption updated with Whisper transcription'
      };
    } catch (e: any) {
      return reply.code(500).send({ error: e.message });
    }
  });
}
