import sharp from "sharp";

/**
 * Colouring-page outline of a flat vector picture (the clipart library).
 *
 * The old way (greyscale + edge filter) lost white or pale subjects on the
 * white page (cockatoo, sheep, cow, duck), lost edges between colours of
 * similar brightness (ladybug spots on red) and drew hairline strokes too thin
 * for a three-year-old to colour inside. This compares real colours and the
 * picture's own transparency, then thickens the lines.
 */
export async function vectorToLineArt(svg: Buffer, size = 1024, lineRadius = 3): Promise<Buffer> {
  const pad = Math.round(size * 0.06);
  const inner = size - pad * 2;
  const { data, info } = await sharp(svg, { density: 300 })
    .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w = info.width, h = info.height;

  // Colour of each pixel with transparency folded in, so "nothing" differs
  // from white and pale shapes still get an outline.
  const differs = (a: number, b: number) => {
    const aa = data[a + 3], ba = data[b + 3];
    if (Math.abs(aa - ba) > 90) return true;
    if (aa < 40 && ba < 40) return false;
    return Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1]) + Math.abs(data[a + 2] - data[b + 2]) > 40;
  };

  const edge = new Uint8Array(w * h);
  for (let y = 0; y < h - 1; y++) {
    for (let x = 0; x < w - 1; x++) {
      const i = y * w + x;
      if (differs(i * 4, (i + 1) * 4) || differs(i * 4, (i + w) * 4)) edge[i] = 1;
    }
  }

  // Thicken: separable max filter (square brush of radius lineRadius).
  const horiz = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    let run = -1e9;
    for (let x = 0; x < w; x++) { if (edge[y * w + x]) run = x; if (x - run <= lineRadius) horiz[y * w + x] = 1; }
    run = 1e9;
    for (let x = w - 1; x >= 0; x--) { if (edge[y * w + x]) run = x; if (run - x <= lineRadius) horiz[y * w + x] = 1; }
  }
  const out = Buffer.alloc(w * h, 255);
  for (let x = 0; x < w; x++) {
    let run = -1e9;
    for (let y = 0; y < h; y++) { if (horiz[y * w + x]) run = y; if (y - run <= lineRadius) out[y * w + x] = 0; }
    run = 1e9;
    for (let y = h - 1; y >= 0; y--) { if (horiz[y * w + x]) run = y; if (run - y <= lineRadius) out[y * w + x] = 0; }
  }

  return sharp(out, { raw: { width: w, height: h, channels: 1 } }).blur(0.6).png().toBuffer();
}
