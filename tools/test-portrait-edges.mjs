import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import puppeteer from 'puppeteer';

// These formerly visible green-screen fringes lie in warm-colored hair and
// costume details. Regions are fractions of each portrait's own size, so the
// same check covers the square cinema3d portraits and the taller full-body
// sheets the guides use today. Jade and foxfire are meant to keep their own
// green/blue colors, so only near-transparent edges are counted.
const regions = {
  rongrong: ['rongrong-cinema3d.webp', 0.295, 0.079, 0.708, 0.301, 100],
  luye: ['luye-fullbody.webp', 0.236, 0.000, 0.649, 0.190, 200],
  zhiya: ['zhiya-cinema3d.webp', 0.236, 0.158, 0.590, 0.324, 200],
  diyan: ['diyan-v61.webp', 0.324, 0.000, 0.672, 0.182, 60],
};
// Solid costume detail that must survive any future cut-out work.
const colors = [
  ['yuchen', 645, 579, [28, 70, 54, 254]],
  ['moonfox', 744, 627, [62, 79, 105, 254]],
];
const read = file => readFile(new URL(`../public/art/${file}`, import.meta.url)).then(data => data.toString('base64'));

const browser = await puppeteer.launch({headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox']});
try {
  const page = await browser.newPage();
  for (const [id, [file, left, top, right, bottom, limit]] of Object.entries(regions)) {
    const data = await read(file);
    const count = await page.evaluate(async ({data, left, top, right, bottom}) => {
      const image = new Image(); image.src = `data:image/webp;base64,${data}`; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d', {willReadFrequently: true}); ctx.drawImage(image, 0, 0);
      const {data: pixels} = ctx.getImageData(0, 0, canvas.width, canvas.height); let count = 0;
      const alpha = (x,y) => x < 0 || y < 0 || x >= canvas.width || y >= canvas.height ? 0 : pixels[(y*canvas.width+x)*4+3];
      const x0 = Math.round(left * canvas.width), x1 = Math.round(right * canvas.width);
      const y0 = Math.round(top * canvas.height), y1 = Math.round(bottom * canvas.height);
      for (let y=y0; y<y1; y++) for (let x=x0; x<x1; x++) {
        const i = (y*canvas.width+x)*4, r=pixels[i], g=pixels[i+1], b=pixels[i+2];
        if (pixels[i+3] <= 128 || g <= r*.85+3 || g <= b*1.5 || g <= 50) continue;
        let nearTransparent = false;
        for (let dy=-4; dy<=4 && !nearTransparent; dy++) for (let dx=-4; dx<=4; dx++) if (alpha(x+dx,y+dy) <= 15) {nearTransparent = true; break;}
        if (nearTransparent) count++;
      }
      return count;
    }, {data, left, top, right, bottom});
    assert.ok(count < limit, `${id}: 边缘残留过多绿幕色 (${count})`);
  }
  for (const [id, x, y, expected] of colors) {
    const data = await read(`${id}-v61.webp`);
    const pixel = await page.evaluate(async ({data,x,y}) => {
      const image = new Image(); image.src = `data:image/webp;base64,${data}`; await image.decode();
      const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      const ctx = canvas.getContext('2d'); ctx.drawImage(image,0,0); return [...ctx.getImageData(x,y,1,1).data];
    }, {data,x,y});
    assert.ok(pixel.every((channel, index) => Math.abs(channel - expected[index]) <= 6), `${id}: 玉色服装和蓝色细节应保持原色`);
  }
  console.log('✓ 人物发丝边缘绿幕残留减少，玉色与蓝色细节保留');
} finally { await browser.close(); }
