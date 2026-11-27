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

app.post('/render', async (req, res) => {
  try {
    const { scenes } = req.body;
    if (!scenes || !Array.isArray(scenes) || scenes.length === 0) {
      return res.status(400).json({ error: 'Массив scenes пустой' });
    }

    const serveUrl = await getBundle();
    const inputProps = { scenes };

    const composition = await selectComposition({
      serveUrl,
      id: 'Documentary',
      inputProps,
    });

    const fileName = `video_${Date.now()}.mp4`;
    const outputLocation = path.join(outDir, fileName);

    await renderMedia({
      composition,
      serveUrl,
      codec: 'h264',
      outputLocation,
      inputProps,
      chromiumOptions: {
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
      },
    });

    const protocol = req.headers['x-forwarded-proto'] || req.protocol;
    const host = req.get('host');
    const videoUrl = `${protocol}://${host}/videos/${fileName}`;

    res.json({ status: 'done', videoUrl });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req, res) => res.send('Remotion Render Server is running!'));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
