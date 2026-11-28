const express = require('express');
const path = require('path');
const fs = require('fs');
const { bundle } = require('@remotion/bundler');
const { renderMedia, selectComposition } = require('@remotion/renderer');

const app = express();
app.use(express.json({ limit: '50mb' }));

const outDir = path.join(__dirname, 'out');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir);
app.use('/videos', express.static(outDir));

let bundleLocation = null;

async function getBundle() {
  if (!bundleLocation) {
    bundleLocation = await bundle({
      entryPoint: path.resolve(__dirname, './src/index.js'),
    });
  }
  return bundleLocation;
}

app.post('/render', (req, res) => {
  const { scenes } = req.body;
  if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
    return res.status(400).json({ error: 'Массив scenes пустой' });
  }

  const fileName = `video_${Date.now()}.mp4`;
  const outputLocation = path.join(outDir, fileName);
  const protocol = req.headers['x-forwarded-proto'] || req.protocol;
  const host = req.get('host');
  const videoUrl = `${protocol}://${host}/videos/${fileName}`;

  res.json({ status: 'rendering', videoUrl });

  (async () => {
    try {
      console.log(`Start rendering ${fileName}...`);
      const serveUrl = await getBundle();
      const inputProps = { scenes };

      const composition = await selectComposition({
        serveUrl,
        id: 'Documentary',
        inputProps,
      });

      await renderMedia({
        composition,
        serveUrl,
        codec: 'h264',
        outputLocation,
        inputProps,
        concurrency: 2,
        offthreadVideoCacheSizeInBytes: 128 * 1024 * 1024,
        chromiumOptions: {
          args: [
            '--no-sandbox',
            '--disable-setuid-sandbox',
            '--disable-dev-shm-usage',
            '--disable-gpu',
          ],
        },
      });
      console.log(`Finished rendering ${fileName}!`);
    } catch (err) {
      console.error(`Error rendering ${fileName}:`, err);
    }
  })();
});

app.get('/', (req, res) => res.send('Remotion Render Server is running!'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
