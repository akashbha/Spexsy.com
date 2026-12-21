const sharp = require('sharp'),
  fs = require('fs');
(async () => {
  const map = {};
  fs.mkdirSync('public/eyewear', { recursive: true });
  for (const file of fs.readdirSync('src/assets/images').filter((f) => f.endsWith('.jpg'))) {
    const src = '/src/assets/images/' + file,
      img = sharp('.' + src);
    const { width, height } = await img.metadata();
    const name = '/eyewear/spexsy-' + file.replace(/_\d+\.jpg$/, '').replaceAll('_', '-');
    const sizes = [...new Set([Math.min(480, width), Math.min(900, width), width])];
    for (const w of sizes)
      await img
        .clone()
        .resize(w)
        .avif({ quality: 65, effort: 3 })
        .toFile('public' + name + '-' + w + '.avif');
    map[src] = { width, height, name, sizes };
  }
  fs.writeFileSync('src/seo/images.json', JSON.stringify(map, null, 2));
})();
