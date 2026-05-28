const axios = require('axios');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { v4: uuidv4 } = require('uuid');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const ffmpeg = require('fluent-ffmpeg');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

// Config — read from environment or .env.local
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;
const R2_PUBLIC_DOMAIN = process.env.R2_PUBLIC_DOMAIN || process.env.R2_ATTACHMENT_PUBLIC_DOMAIN;
const R2_MANAGER_INTERNAL_SECRET = process.env.R2_MANAGER_INTERNAL_SECRET || 'LUMINA_INTERNAL_SYNC_SECRET_2026';
const AXIOS_TIMEOUT = parseInt(process.env.VIDEO_PROCESS_AXIOS_TIMEOUT_MS || '30000', 10);

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in env');
  process.exit(1);
}
if (!R2_PUBLIC_DOMAIN) {
  console.error('Missing R2 public domain (R2_PUBLIC_DOMAIN or R2_ATTACHMENT_PUBLIC_DOMAIN)');
  process.exit(1);
}

const VIDEO_EXTS = new Set(['mp4','webm','mkv','mov','avi','ts','m2ts']);

async function listUploads(prefix = 'uploads/') {
  const res = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
    action: 'list-objects',
    prefix,
  }, {
    headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    timeout: AXIOS_TIMEOUT
  });
  return (res.data?.contents || []);
}

async function getLatestBrandingUrl() {
  const res = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
    action: 'get-latest-attachment'
  }, {
    headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    timeout: AXIOS_TIMEOUT
  });
  return res.data?.url;
}

const probe = (p) => new Promise((resolve, reject) => ffmpeg.ffprobe(p, (err, data) => err ? reject(err) : resolve(data)));

async function processOne(item, brandingUrl) {
  try {
    if (!item.Key) return false;
    if (item.Key.includes('lumina_merged')) {
      console.log('Skipping already branded:', item.Key);
      return false;
    }

    const ext = (item.Key.split('.').pop() || '').toLowerCase();
    if (!VIDEO_EXTS.has(ext)) {
      // skip non-video
      return false;
    }

    const publicUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, '')}/${item.Key}`;
    const parts = item.Key.split('/');
    const ownerId = parts[1] || 'system';
    const filename = parts.slice(2).join('/') || item.Key;

    console.log('Processing:', item.Key);

    // Download original
    const tmpOriginal = path.join(os.tmpdir(), `orig_${uuidv4()}.${ext}`);
    const resp = await axios.get(publicUrl, { responseType: 'stream', timeout: AXIOS_TIMEOUT });
    await new Promise((resolve, reject) => {
      const w = fs.createWriteStream(tmpOriginal);
      resp.data.pipe(w);
      w.on('finish', resolve);
      w.on('error', reject);
    });

    // Download branding
    const tmpBrand = path.join(os.tmpdir(), `brand_${uuidv4()}.mp4`);
    const brandResp = await axios.get(brandingUrl, { responseType: 'stream', timeout: AXIOS_TIMEOUT });
    await new Promise((resolve, reject) => {
      const w = fs.createWriteStream(tmpBrand);
      brandResp.data.pipe(w);
      w.on('finish', resolve);
      w.on('error', reject);
    });

    // Probe
    let mainMeta = { format: { duration: 0 }, streams: [] };
    let brandingMeta = { format: { duration: 0 }, streams: [] };
    try { mainMeta = await probe(tmpOriginal); } catch (e) { console.warn('Probe original failed', e.message); }
    try { brandingMeta = await probe(tmpBrand); } catch (e) { console.warn('Probe branding failed', e.message); }

    const mainHasAudio = (mainMeta.streams || []).some(s => s.codec_type === 'audio');
    const brandHasAudio = (brandingMeta.streams || []).some(s => s.codec_type === 'audio');

    const outputName = `lumina_merged_${uuidv4()}.mp4`;
    const outputPath = path.join(os.tmpdir(), outputName);

    let command = ffmpeg().input(tmpOriginal).input(tmpBrand);
    const filterGraph = [
      '[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1[v0]',
      '[1:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1[v1]'
    ];

    let concatInputs = '[v0]';
    if (mainHasAudio) concatInputs += '[0:a]'; else {
      const duration = mainMeta.format.duration || 0;
      filterGraph.push(`anullsrc=channel_layout=stereo:sample_rate=44100:d=${duration}[a0]`);
      concatInputs += '[a0]';
    }
    concatInputs += '[v1]';
    if (brandHasAudio) concatInputs += '[1:a]'; else {
      const duration = brandingMeta.format.duration || 0;
      filterGraph.push(`anullsrc=channel_layout=stereo:sample_rate=44100:d=${duration}[a1]`);
      concatInputs += '[a1]';
    }
    filterGraph.push(`${concatInputs}concat=n=2:v=1:a=1[outv][outa]`);

    await new Promise((resolve, reject) => {
      command.complexFilter(filterGraph).map('[outv]').map('[outa]').videoCodec('libx264').audioCodec('aac')
      .on('error', (err) => reject(err))
      .on('end', () => resolve())
      .save(outputPath);
    });

    // Upload merged
    const r2Res = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
      action: 'get-upload-url',
      fileName: outputName,
      contentType: 'video/mp4',
      internalSecret: R2_MANAGER_INTERNAL_SECRET
    }, {
      headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
      timeout: AXIOS_TIMEOUT
    });

    const { signedUrl, publicUrl } = r2Res.data;
    const fileContent = fs.readFileSync(outputPath);
    await axios.put(signedUrl, fileContent, { headers: { 'Content-Type': 'video/mp4', 'Content-Length': fileContent.length }, maxBodyLength: Infinity, timeout: AXIOS_TIMEOUT });

    // Update existing DB record if present (match by original URL), otherwise insert
    try {
      const origUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, '')}/${item.Key}`;

      // Try to find an existing record that references the original object URL
      const lookupUrl = `${SUPABASE_URL}/rest/v1/videos?video_url=eq.${encodeURIComponent(origUrl)}`;
      const lookupRes = await axios.get(lookupUrl, {
        headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_ANON_KEY },
        timeout: AXIOS_TIMEOUT
      });

      const existing = Array.isArray(lookupRes.data) && lookupRes.data.length > 0 ? lookupRes.data[0] : null;

      if (existing && existing.id) {
        // PATCH to update the existing record to point to the branded URL
        const patchUrl = `${SUPABASE_URL}/rest/v1/videos?id=eq.${existing.id}`;
        const newCaption = existing.caption && typeof existing.caption === 'string' && existing.caption.startsWith('Branded:')
          ? existing.caption
          : `Branded: ${existing.caption || filename}`;

        await axios.patch(patchUrl, {
          video_url: publicUrl,
          caption: newCaption,
          duration: parseFloat(mainMeta.format.duration) || 0,
          updated_at: new Date().toISOString()
        }, {
          headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
          timeout: AXIOS_TIMEOUT
        });

        console.log('Updated existing video record', existing.id, '->', publicUrl);
      } else {
        // No existing record — insert a new one
        await axios.post(`${SUPABASE_URL}/rest/v1/videos`, {
          user_id: ownerId,
          caption: `Branded: ${filename}`,
          video_url: publicUrl,
          thumbnail_url: '',
          category: 'Amateur',
          duration: parseFloat(mainMeta.format.duration) || 0,
          duration_unit: 'sec',
          actors: '',
          tags: [],
          subtags: '',
          coplayer: '',
          is_premium: false,
          status: 'published'
        }, {
          headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
          timeout: AXIOS_TIMEOUT
        });

        console.log('Inserted branded record for', item.Key, '->', publicUrl);
      }
    } catch (dbErr) {
      console.warn('DB update/insert failed for', publicUrl, dbErr.message || dbErr.response?.data);
    }

    // Cleanup
    try { fs.unlinkSync(tmpOriginal); } catch (e) {}
    try { fs.unlinkSync(tmpBrand); } catch (e) {}
    try { fs.unlinkSync(outputPath); } catch (e) {}

    return true;
  } catch (err) {
    console.error('Error processing item', item.Key, err.message || err);
    return false;
  }
}

async function run() {
  console.log('Starting reprocess branding worker...');
  const list = await listUploads('uploads/');
  if (!list || list.length === 0) {
    console.log('No uploads found');
    return;
  }

  const brandingUrl = await getLatestBrandingUrl();
  if (!brandingUrl) {
    console.error('No branding video found');
    return;
  }

  console.log('Found branding video url:', brandingUrl);

  // Process sequentially (to avoid high CPU/memory); you can increase concurrency if desired
  for (const item of list) {
    await processOne(item, brandingUrl);
  }

  console.log('Reprocess complete');
}

run().catch(err => { console.error(err); process.exit(1); });
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { v4: uuidv4 } = require('uuid');
const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const ffmpeg = require('fluent-ffmpeg');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

// Config from env or .env.local
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const R2_PUBLIC_DOMAIN = process.env.R2_PUBLIC_DOMAIN || process.env.R2_ATTACHMENT_PUBLIC_DOMAIN || '';
const R2_MANAGER_INTERNAL_SECRET = process.env.R2_MANAGER_INTERNAL_SECRET || 'LUMINA_INTERNAL_SYNC_SECRET_2026';
const AXIOS_TIMEOUT = parseInt(process.env.VIDEO_PROCESS_AXIOS_TIMEOUT_MS || '30000', 10);

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_KEY in env');
  process.exit(1);
}

// Utility: probe
const probe = (p) => new Promise((resolve, reject) => {
  ffmpeg.ffprobe(p, (err, data) => {
    if (err) reject(err);
    else resolve(data);
  });
});

async function listUploads() {
  const res = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
    action: 'list-objects',
    prefix: 'uploads/'
  }, {
    headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` },
    timeout: AXIOS_TIMEOUT
  });
  return res.data.contents || [];
}

async function getLatestBranding() {
  const res = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
    action: 'get-latest-attachment',
    bucketType: 'attachment'
  }, {
    headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` },
    timeout: AXIOS_TIMEOUT
  });
  return res.data?.url;
}

async function getUploadUrl(targetName) {
  const res = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
    action: 'get-upload-url',
    fileName: targetName,
    contentType: 'video/mp4',
    internalSecret: R2_MANAGER_INTERNAL_SECRET
  }, {
    headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` },
    timeout: AXIOS_TIMEOUT
  });
  return res.data;
}

async function reprocessOne(item, brandingUrl) {
  try {
    if (!item.Key) return false;
    const key = item.Key;
    // Skip already branded files
    if (key.includes('lumina_merged') || key.includes('_merged_')) {
      console.log('Skipping already branded:', key);
      return false;
    }

    const fileExt = (key.split('.').pop() || '').toLowerCase();
    if (!['mp4','webm','mkv','mov'].includes(fileExt)) {
      console.log('Skipping non-video:', key);
      return false;
    }

    const publicUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, '')}/${key}`;
    console.log('Processing:', publicUrl);

    const tmpMain = path.join(os.tmpdir(), `reproc_main_${uuidv4()}.${fileExt}`);
    const tmpBrand = path.join(os.tmpdir(), `reproc_brand_${uuidv4()}.mp4`);
    const outputName = `lumina_merged_${uuidv4()}.mp4`;
    const outputPath = path.join(os.tmpdir(), outputName);

    // Download main
    const mainRes = await axios.get(publicUrl, { responseType: 'stream', timeout: AXIOS_TIMEOUT });
    const mainWriter = fs.createWriteStream(tmpMain);
    mainRes.data.pipe(mainWriter);
    await new Promise((r, rej) => { mainWriter.on('finish', r); mainWriter.on('error', rej); });

    // Download branding
    const brandRes = await axios.get(brandingUrl, { responseType: 'stream', timeout: AXIOS_TIMEOUT });
    const brandWriter = fs.createWriteStream(tmpBrand);
    brandRes.data.pipe(brandWriter);
    await new Promise((r, rej) => { brandWriter.on('finish', r); brandWriter.on('error', rej); });

    // Probe
    let mainMeta = { format: { duration: 0 }, streams: [] };
    let brandMeta = { format: { duration: 0 }, streams: [] };
    try { mainMeta = await probe(tmpMain); } catch (e) { console.warn('Probe main failed', e.message); }
    try { brandMeta = await probe(tmpBrand); } catch (e) { console.warn('Probe brand failed', e.message); }

    const mainHasAudio = (mainMeta.streams || []).some(s => s.codec_type === 'audio');
    const brandHasAudio = (brandMeta.streams || []).some(s => s.codec_type === 'audio');

    // Build ffmpeg filtergraph similar to process.js
    let command = ffmpeg()
      .input(tmpMain)
      .input(tmpBrand);

    const filterGraph = [
      '[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1[v0]',
      '[1:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1[v1]'
    ];

    let concatInputs = '[v0]';
    if (mainHasAudio) concatInputs += '[0:a]';
    else {
      const duration = mainMeta.format.duration || 0;
      filterGraph.push(`anullsrc=channel_layout=stereo:sample_rate=44100:d=${duration}[a0]`);
      concatInputs += '[a0]';
    }
    concatInputs += '[v1]';
    if (brandHasAudio) concatInputs += '[1:a]';
    else {
      const duration = brandMeta.format.duration || 0;
      filterGraph.push(`anullsrc=channel_layout=stereo:sample_rate=44100:d=${duration}[a1]`);
      concatInputs += '[a1]';
    }
    filterGraph.push(`${concatInputs}concat=n=2:v=1:a=1[outv][outa]`);

    command
      .complexFilter(filterGraph)
      .map('[outv]')
      .map('[outa]')
      .videoCodec('libx264')
      .audioCodec('aac')
      .on('error', (err) => { throw err; })
      .save(outputPath);

    // Wait for finish (wrap in promise)
    await new Promise((resolve, reject) => {
      const check = setInterval(() => {
        if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
          clearInterval(check);
          resolve();
        }
      }, 1000);
      // timeout 10 minutes
      setTimeout(() => { clearInterval(check); reject(new Error('FFmpeg timeout')); }, 10 * 60 * 1000);
    });

    // Upload merged
    const uploadInfo = await getUploadUrl(outputName);
    const signedUrl = uploadInfo.signedUrl;
    const publicUrl = uploadInfo.publicUrl;
    const fileContent = fs.readFileSync(outputPath);
    await axios.put(signedUrl, fileContent, { headers: { 'Content-Type': 'video/mp4' }, maxBodyLength: Infinity, timeout: AXIOS_TIMEOUT });

    // Insert DB record (best-effort)
    const parts = key.split('/');
    const userId = parts[1] || null;
    const filename = parts.pop();
    const tagsArray = [];
    try {
      await axios.post(`${SUPABASE_URL}/rest/v1/videos`, {
        user_id: userId,
        caption: filename || 'Untitled Video',
        video_url: publicUrl,
        thumbnail_url: '',
        category: null,
        duration: parseFloat(mainMeta.format.duration) || 0,
        duration_unit: 'sec',
        actors: '',
        tags: tagsArray,
        subtags: '',
        coplayer: '',
        is_premium: false,
        status: 'published'
      }, {
        headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json', 'Prefer': 'return=representation' },
        timeout: AXIOS_TIMEOUT
      });
    } catch (e) {
      console.warn('DB insert failed for', publicUrl, e.message || e.response?.data);
    }

    // Cleanup
    try { fs.unlinkSync(tmpMain); } catch (e) {}
    try { fs.unlinkSync(tmpBrand); } catch (e) {}
    try { fs.unlinkSync(outputPath); } catch (e) {}

    console.log('Reprocessed and uploaded:', publicUrl);
    return true;
  } catch (err) {
    console.error('Reprocess error for', item.Key, err.message || err.response?.data || err);
    return false;
  }
}

async function run() {
  console.log('Starting reprocess branding worker...');
  const items = await listUploads();
  if (!items || items.length === 0) {
    console.log('No uploads found');
    return;
  }

  const brandingUrl = await getLatestBranding();
  if (!brandingUrl) {
    console.error('No branding video found');
    return;
  }

  console.log('Found branding:', brandingUrl);

  // Process sequentially to avoid CPU overload; can be parallelized with care
  for (const item of items) {
    await reprocessOne(item, brandingUrl);
  }

  console.log('Reprocess worker complete');
}

run().catch(e => { console.error('Worker failed', e); process.exit(1); });
