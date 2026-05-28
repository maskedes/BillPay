const ffmpegPath = require('ffmpeg-static');
const ffprobePath = require('ffprobe-static').path;
const ffmpeg = require('fluent-ffmpeg');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { v4: uuidv4 } = require('uuid');
const axios = require('axios');

ffmpeg.setFfmpegPath(ffmpegPath);
ffmpeg.setFfprobePath(ffprobePath);

// Multer setup for temporary file storage
const upload = multer({ dest: os.tmpdir() });

// Env vars
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://qpcajgjkqdgwonazgcpu.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
// Anon key is public/publishable — safe to hardcode as fallback
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_A237N5hzAB3d3TDL7drpXw_8kcrl765';
// Internal secret for r2-manager requests (make configurable)
const R2_MANAGER_INTERNAL_SECRET = process.env.R2_MANAGER_INTERNAL_SECRET || 'LUMINA_INTERNAL_SYNC_SECRET_2026';
// Network timeouts (ms)
const AXIOS_TIMEOUT = parseInt(process.env.VIDEO_PROCESS_AXIOS_TIMEOUT_MS || '30000', 10);

module.exports = async (req, res) => {
  // Handle CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    return res.status(500).json({ error: 'Server configuration error: Missing Supabase keys' });
  }

  upload.single('video')(req, res, async (err) => {
    if (err) return res.status(500).json({ error: 'Failed to parse upload' });
    if (!req.file) return res.status(400).json({ error: 'No video file provided' });

    const mainVideoPath = req.file.path;
    const originalName = req.file.originalname || `upload_${uuidv4()}.mp4`;
    const outputFileName = `lumina_merged_${uuidv4()}.mp4`;
    const outputPath = path.join(os.tmpdir(), outputFileName);
    let endVideoPath = '';

    // Respect attachEndVideo flag from the request body (multipart form fields)
    const attachEndVideo = req.body && (req.body.attachEndVideo === 'true' || req.body.attachEndVideo === true);
    // Allow overriding internal secret via env var
    const INTERNAL_SYNC_SECRET = process.env.LUMINA_INTERNAL_SYNC_SECRET || process.env.INTERNAL_SYNC_SECRET || 'LUMINA_INTERNAL_SYNC_SECRET_2026';

    try {
      // If attachEndVideo is false, skip merging and upload original file directly
      if (!attachEndVideo) {
        console.log('attachEndVideo=false — performing direct upload of original file');

        try {
          const directFileName = `${path.parse(originalName).name}_${uuidv4()}${path.extname(originalName) || '.mp4'}`;
          const r2Response = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
            action: 'get-upload-url',
            fileName: directFileName,
            contentType: 'video/mp4',
            internalSecret: INTERNAL_SYNC_SECRET
          }, {
            headers: { 
              'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
              'apikey': SUPABASE_ANON_KEY,
              'Content-Type': 'application/json'
            }
          });

          const { signedUrl, publicUrl } = r2Response.data;
          const fileContent = fs.readFileSync(mainVideoPath);
          await axios.put(signedUrl, fileContent, { headers: { 'Content-Type': 'video/mp4' } });

          // Insert DB record (best-effort)
          const { 
            userId, caption, category, duration, durationUnit, 
            actors, tags, subtags, coplayer, isPremium, status, thumbnailUrl 
          } = req.body;

          const tagsArray = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [];

          try {
            const dbRes = await axios.post(`${SUPABASE_URL}/rest/v1/videos`, {
              user_id: userId,
              caption: caption || 'Untitled Video',
              video_url: publicUrl,
              thumbnail_url: thumbnailUrl || '',
              category: category || 'Amateur',
              duration: parseFloat(duration) || 0,
              duration_unit: durationUnit || 'min',
              actors: actors || '',
              tags: tagsArray,
              subtags: subtags || '',
              coplayer: coplayer || '',
              is_premium: isPremium === 'true',
              status: status || 'published'
            }, {
              headers: {
                'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
                'apikey': SUPABASE_ANON_KEY,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
              }
            });

            cleanup();
            return res.status(200).json({ publicUrl, videoId: dbRes.data?.[0]?.id || null });
          } catch (dbErr) {
            console.error('Direct upload: DB insertion failed:', dbErr.response?.data || dbErr.message);
            cleanup();
            return res.status(200).json({ publicUrl, warning: 'Storage success, but database entry failed.' });
          }

        } catch (directErr) {
          console.error('Direct upload failed:', directErr.response?.data || directErr.message || directErr);
          cleanup();
          return res.status(500).json({ error: 'Direct upload failed', details: directErr.message || directErr });
        }
      }

      console.log('Fetching branding video from R2 attachment bucket...');

      // 1. Get the URL of the branding video from the R2 manager (with retries)
      let attachmentRes = null;
      const maxAttempts = 3;
      let brandingFetchFailed = false;
      
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          attachmentRes = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
            action: 'get-latest-attachment',
            bucketType: 'attachment',
            internalSecret: R2_MANAGER_INTERNAL_SECRET
          }, {
            headers: {
              'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
              'apikey': SUPABASE_ANON_KEY,
              'Content-Type': 'application/json'
            },
            timeout: AXIOS_TIMEOUT
          });

          if (attachmentRes?.data?.url) break;
        } catch (e) {
          console.warn(`Attempt ${attempt} failed to get attachment from R2:`, e.response?.data || e.message);
          if (attempt === maxAttempts) {
            console.warn('All attempts failed to fetch branding attachment. Falling back to direct upload.');
            brandingFetchFailed = true;
          } else {
            // small backoff
            await new Promise((r) => setTimeout(r, 500 * attempt));
          }
        }
      }

      // FALLBACK: If branding video fetch failed, upload original directly without merging
      if (brandingFetchFailed || !attachmentRes?.data?.url) {
        console.log('Branding video unavailable. Performing fallback direct upload.');
        const fallbackFileName = `${path.parse(originalName).name}_${uuidv4()}${path.extname(originalName) || '.mp4'}`;
        try {
          const r2Response = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
            action: 'get-upload-url',
            fileName: fallbackFileName,
            contentType: 'video/mp4',
            internalSecret: INTERNAL_SYNC_SECRET
          }, {
            headers: { 
              'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
              'apikey': SUPABASE_ANON_KEY,
              'Content-Type': 'application/json'
            }
          });

          const { signedUrl, publicUrl } = r2Response.data;
          const fileContent = fs.readFileSync(mainVideoPath);
          await axios.put(signedUrl, fileContent, { headers: { 'Content-Type': 'video/mp4' } });

          const { userId, caption, category, duration, durationUnit, actors, tags, subtags, coplayer, isPremium, status, thumbnailUrl } = req.body;
          const tagsArray = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [];

          try {
            const dbRes = await axios.post(`${SUPABASE_URL}/rest/v1/videos`, {
              user_id: userId,
              caption: caption || 'Untitled Video',
              video_url: publicUrl,
              thumbnail_url: thumbnailUrl || '',
              category: category || 'Amateur',
              duration: parseFloat(duration) || 0,
              duration_unit: durationUnit || 'min',
              actors: actors || '',
              tags: tagsArray,
              subtags: subtags || '',
              coplayer: coplayer || '',
              is_premium: isPremium === 'true',
              status: status || 'published'
            }, {
              headers: {
                'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
                'apikey': SUPABASE_ANON_KEY,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
              }
            });

            cleanup();
            return res.status(200).json({ publicUrl, videoId: dbRes.data?.[0]?.id || null, fallbackUpload: true });
          } catch (dbErr) {
            console.error('Fallback upload: DB insertion failed:', dbErr.response?.data || dbErr.message);
            cleanup();
            return res.status(200).json({ publicUrl, warning: 'Storage success, but database entry failed.' });
          }
        } catch (fallbackErr) {
          console.error('Fallback direct upload failed:', fallbackErr.response?.data || fallbackErr.message || fallbackErr);
          cleanup();
          return res.status(500).json({ error: 'Direct upload failed', details: fallbackErr.message || fallbackErr });
        }
      }

      const attachmentUrl = attachmentRes?.data?.url;
      if (!attachmentUrl) {
        throw new Error('Branding video URL missing from r2-manager response');
      }
      console.log('Found branding video:', attachmentUrl);

      // 2. Download branding video to temp storage (with retries and timeout)
      let downloadRes = null;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          downloadRes = await axios({ url: attachmentUrl, method: 'GET', responseType: 'stream', timeout: AXIOS_TIMEOUT });
          break;
        } catch (e) {
          console.warn(`Attempt ${attempt} failed to download branding video:`, e.response?.data || e.message);
          if (attempt === maxAttempts) throw new Error('Failed to download branding video');
          await new Promise((r) => setTimeout(r, 300 * attempt));
        }
      }

      const brandingWriter = fs.createWriteStream(endVideoPath);
      await new Promise((resolve, reject) => {
        downloadRes.data.pipe(brandingWriter);
        brandingWriter.on('finish', resolve);
        brandingWriter.on('error', (err) => reject(err));
      });

      if (!fs.existsSync(endVideoPath) || fs.statSync(endVideoPath).size === 0) {
        throw new Error('Downloaded branding video is empty or missing');
      }

      console.log('Branding video downloaded. Probing videos...');
      
      // 2.5 Probe videos to check for audio streams
      const probe = (path) => new Promise((resolve, reject) => {
        ffmpeg.ffprobe(path, (err, data) => {
          if (err) reject(err);
          else resolve(data);
        });
      });

      // Probe metadata (robust to probe failures)
      let mainMeta = null;
      let brandingMeta = null;
      try {
        [mainMeta, brandingMeta] = await Promise.all([probe(mainVideoPath), probe(endVideoPath)]);
      } catch (probeErr) {
        console.warn('FFprobe failed for one of the inputs, attempting individual probes:', probeErr.message || probeErr);
        try { mainMeta = await probe(mainVideoPath); } catch (e) { mainMeta = { format: { duration: 0 }, streams: [] }; }
        try { brandingMeta = await probe(endVideoPath); } catch (e) { brandingMeta = { format: { duration: 0 }, streams: [] }; }
      }

      const mainHasAudio = mainMeta.streams.some(s => s.codec_type === 'audio');
      const brandingHasAudio = brandingMeta.streams.some(s => s.codec_type === 'audio');

      console.log(`Audio detection: Main=${mainHasAudio}, Branding=${brandingHasAudio}`);

      // 3. Perform FFmpeg merge with robust filtergraph
      let command = ffmpeg()
        .input(mainVideoPath)
        .input(endVideoPath);

      const filterGraph = [
        // Standardize video streams
        '[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1[v0]',
        '[1:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1[v1]'
      ];

      let concatInputs = '[v0]';
      
      if (mainHasAudio) {
        concatInputs += '[0:a]';
      } else {
        // Generate silent audio for main if missing, matching its duration
        const duration = (mainMeta && mainMeta.format && mainMeta.format.duration) ? mainMeta.format.duration : 0;
        filterGraph.push(`anullsrc=channel_layout=stereo:sample_rate=44100:d=${duration}[a0]`);
        concatInputs += '[a0]';
      }

      concatInputs += '[v1]';

      if (brandingHasAudio) {
        concatInputs += '[1:a]';
      } else {
        // Generate silent audio for branding if missing
        const duration = (brandingMeta && brandingMeta.format && brandingMeta.format.duration) ? brandingMeta.format.duration : 0;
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
        .on('error', (err) => {
          console.error('FFmpeg error:', err);
          res.status(500).json({ error: 'Video processing failed', details: err.message });
          cleanup();
        })
        .on('end', async () => {
          console.log('FFmpeg merge complete. Uploading result...');
          
            try {
            // 4. Get upload URL for the merged result
            const r2Response = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
              action: 'get-upload-url',
              fileName: outputFileName,
              contentType: 'video/mp4',
              internalSecret: R2_MANAGER_INTERNAL_SECRET
            }, {
              headers: {
                'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
                'apikey': SUPABASE_ANON_KEY,
                'Content-Type': 'application/json'
              },
              timeout: AXIOS_TIMEOUT
            });

            const { signedUrl, publicUrl } = r2Response.data;

            // 5. Final upload (streamed buffer)
            const fileContent = fs.readFileSync(outputPath);
            await axios.put(signedUrl, fileContent, {
              headers: { 'Content-Type': 'video/mp4', 'Content-Length': fileContent.length },
              maxBodyLength: Infinity,
              timeout: AXIOS_TIMEOUT
            });

            // 6. DB Insertion & Safety Check
            const { 
              userId, caption, category, duration, durationUnit, 
              actors, tags, subtags, coplayer, isPremium, status, thumbnailUrl 
            } = req.body;
            
            console.log(`Pipeline: Preparing DB insert for user ${userId}...`);

            // Basic Moderation (Banned Keywords)
            const bannedKeywords = ['scam', 'spam', 'fake', 'hack']; // Expand as needed
            const isUnsafe = bannedKeywords.some(word => 
              (caption?.toLowerCase().includes(word)) || 
              (tags?.toLowerCase().includes(word))
            );

            if (isUnsafe) {
              console.warn('Safety Guard: Blocked potentially unsafe content');
              return res.status(403).json({ error: 'Content failed moderation check' });
            }

            // Format tags as array for Step 1 schema fix
            const tagsArray = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [];

            try {
              const dbRes = await axios.post(`${SUPABASE_URL}/rest/v1/videos`, {
                user_id: userId,
                caption: caption || 'Untitled Video',
                video_url: publicUrl,
                thumbnail_url: thumbnailUrl || '',
                category: category || 'Amateur',
                duration: parseFloat(duration) || 0,
                duration_unit: durationUnit || 'min',
                actors: actors || '',
                tags: tagsArray,
                subtags: subtags || '',
                coplayer: coplayer || '',
                is_premium: isPremium === 'true',
                status: isUnsafe ? 'flagged' : (status || 'published')
              }, {
                headers: {
                  'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
                  'apikey': SUPABASE_ANON_KEY,
                  'Content-Type': 'application/json',
                  'Prefer': 'return=representation'
                }
              });

              console.log('Pipeline Success: Database record created.');
              res.status(200).json({ 
                publicUrl: publicUrl,
                videoId: dbRes.data?.[0]?.id || null
              });
            } catch (dbErr) {
              console.error('Database insertion failed:', dbErr.response?.data || dbErr.message);
              // Return 200 since storage was successful, but warn about DB
              res.status(200).json({ 
                publicUrl: publicUrl,
                warning: 'Storage success, but database entry failed. Please sync library.',
                error: dbErr.message
              });
            }

          } catch (processErr) {
            console.error('Final upload error:', processErr);
            res.status(500).json({ error: 'Failed to save processed video to storage' });
          } finally {
            cleanup();
          }
        })
        .save(outputPath);

    } catch (error) {
      console.error('Processing error:', error);
      res.status(500).json({ error: error.message });
      cleanup();
    }

    function cleanup() {
      try {
        if (fs.existsSync(mainVideoPath)) fs.unlinkSync(mainVideoPath);
        if (endVideoPath && fs.existsSync(endVideoPath)) fs.unlinkSync(endVideoPath);
        if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      } catch (e) {}
    }
  });
};
