import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { toDrawableImage } from './drawable';

/** Un carré rouge posé au milieu d'un fond transparent. */
function cutout() {
  return sharp({
    create: { width: 800, height: 864, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  }).composite([
    {
      input: { create: { width: 400, height: 400, channels: 4, background: '#e63946' } },
    },
  ]);
}

describe('toDrawableImage', () => {
  it('passe un WebP en PNG, transparence gardée et réduit', async () => {
    const webp = await cutout().webp().toBuffer();
    const image = await toDrawableImage(webp, 'image/webp');
    assert.equal(image.type, 'image/png');
    const { data, info } = await sharp(image.bytes).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.channels, 4);
    assert.equal(info.height, 640);
    assert.equal(data[3], 0, 'le coin devrait rester transparent');
    const middle = (Math.floor(info.height / 2) * info.width + Math.floor(info.width / 2)) * 4;
    assert.equal(data[middle + 3], 255, 'le sujet devrait rester opaque');
  });

  it('laisse un JPEG et un PNG tels quels', async () => {
    for (const type of ['image/jpeg', 'image/png', 'image/png; charset=binary']) {
      const bytes = Buffer.from([1, 2, 3]);
      const image = await toDrawableImage(bytes, type);
      assert.equal(image.bytes, bytes);
      assert.equal(image.type, type);
    }
  });

  it('rend dessinable un WebP que Satori refuse', async () => {
    const draw = async (bytes: Buffer, type: string) => {
      const src = `data:${type};base64,${bytes.toString('base64')}`;
      const response = new ImageResponse(
        { type: 'img', key: null, props: { src, width: 100, height: 108 } },
        { width: 100, height: 108 },
      );
      return Buffer.from(await response.arrayBuffer());
    };
    const webp = await cutout().webp().toBuffer();
    // Le jour où Satori lira le WebP, ce test le dira : la conversion sera de trop.
    await assert.rejects(draw(webp, 'image/webp'));
    const { bytes, type } = await toDrawableImage(webp, 'image/webp');
    assert.equal((await sharp(await draw(bytes, type)).metadata()).format, 'png');
  });
});
