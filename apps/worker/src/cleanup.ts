import fs from 'fs';
import path from 'path';
import cron from 'node-cron';
import { prisma } from '@clipforge/database';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function cleanupOldFiles(dirPath: string, maxAgeMs: number, filterPrefix?: string, keep?: Set<string>) {
  if (!fs.existsSync(dirPath)) return;
  
  const files = fs.readdirSync(dirPath);
  const now = Date.now();

  for (const file of files) {
    if (filterPrefix && !file.startsWith(filterPrefix)) continue;
    if (keep?.has(file)) continue; // masih dipakai klip di database

    const fullPath = path.join(dirPath, file);
    try {
      const stats = fs.statSync(fullPath);
      if (stats.isFile() && (now - stats.mtimeMs > maxAgeMs)) {
        fs.unlinkSync(fullPath);
        console.log(`[Cleanup] Deleted old file: ${file}`);
      }
    } catch (e: any) {
      console.error(`[Cleanup] Failed to stat/delete ${file}:`, e.message);
    }
  }
}

export function startCleanupCron() {
  // Run every midnight
  cron.schedule('0 0 * * *', async () => {
    try {
      console.log('[Cleanup] Running daily cleanup cron job...');
      
      // Clean worker temp files (temp_*, transcript_*, subs_*)
      const workerDir = path.join(__dirname, '..');
      cleanupOldFiles(workerDir, ONE_DAY_MS, 'temp_');
      cleanupOldFiles(workerDir, ONE_DAY_MS, 'transcript_');
      cleanupOldFiles(workerDir, ONE_DAY_MS, 'subs_');

      // Hanya hapus render yang tidak direferensikan klip mana pun.
      // File yang masih dipakai jangan disentuh, kalau tidak library menampilkan video mati.
      const clips = await prisma.clip.findMany({
        where: { renderedFileKey: { not: null } },
        select: { renderedFileKey: true },
      });
      const keep = new Set<string>();
      for (const clip of clips) {
        const base = clip.renderedFileKey?.split('/').pop();
        if (base) keep.add(decodeURIComponent(base));
      }

      cleanupOldFiles(path.join(__dirname, '../../web/public/renders'), ONE_DAY_MS * 7, undefined, keep);
      cleanupOldFiles(path.join(__dirname, '../../api/public/renders'), ONE_DAY_MS * 7, undefined, keep);

      // Upload source yang tidak dipakai proyek mana pun (ditinggal setelah upload).
      const projects = await prisma.project.findMany({
        where: { sourceFileKey: { not: null } },
        select: { sourceFileKey: true },
      });
      const keepUploads = new Set<string>();
      for (const p of projects) {
        if (p.sourceFileKey) keepUploads.add(path.basename(p.sourceFileKey));
      }
      cleanupOldFiles(path.join(__dirname, '../../api/uploads'), ONE_DAY_MS, undefined, keepUploads);
      
      console.log('[Cleanup] Cleanup complete.');
    } catch (e: any) {
      console.error('[Cleanup] Cron failed:', e.message);
    }
  });
  
  console.log('Cleanup cron job scheduled (runs daily at midnight).');
}
