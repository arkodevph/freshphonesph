import "reflect-metadata";
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {
  normalizeProfilePhoto,
  profilePhotoMaxBytes,
} from "../src/auth/profile-photo";

test("profile pictures decode supported raster formats, crop to256square and strip metadata", async () => {
  for (const format of ["png", "jpeg", "webp"] as const) {
    const buffer = await sharp({
      create: { width: 40, height: 80, channels: 3, background: "#df43a3" },
    })
      .withMetadata({ exif: { IFD0: { Artist: "Private metadata" } } })
      .toFormat(format)
      .toBuffer();

    const image = await normalizeProfilePhoto({
      buffer,
      size: buffer.length,
      mimetype: `image/${format}`,
      originalname: "picture",
    });

    assert.match(image, /^data:image\/jpeg;base64,/);

    const normalized = Buffer.from(image.split(",")[1], "base64");

    const metadata = await sharp(normalized).metadata();

    assert.equal(metadata.width, 256);

    assert.equal(metadata.height, 256);

    assert.equal(metadata.format, "jpeg");

    assert.equal(metadata.exif, undefined);

    assert.equal(metadata.icc, undefined);

    assert.ok(normalized.length <= 64 * 1024);
  }
});

test("profile picture validation rejects missing, oversized, spoofed, corrupt and excessive-pixel images", async () => {
  const png = await sharp({
    create: { width: 8, height: 8, channels: 3, background: "#123456" },
  })
    .png()
    .toBuffer();

  await assert.rejects(normalizeProfilePhoto(), /Choose a profile picture/);

  for (const [buffer, mimetype, size] of [
    [Buffer.alloc(0), "image/png", 0],
    [png, "image/png", profilePhotoMaxBytes + 1],
    [Buffer.alloc(profilePhotoMaxBytes + 1), "image/png", 10],
    [png, "image/jpeg", png.length],
    [
      Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"),
      "image/svg+xml",
      40,
    ],
    [png.subarray(0, 8), "image/png", 8],
  ] as const) {
    await assert.rejects(
      normalizeProfilePhoto({
        buffer,
        mimetype,
        size,
        originalname: "invalid",
      }),
    );
  }

  const excessive = await sharp({
    create: { width: 4001, height: 4000, channels: 3, background: "#fff" },
  })
    .png()
    .toBuffer();

  await assert.rejects(
    normalizeProfilePhoto({
      buffer: excessive,
      mimetype: "image/png",
      size: excessive.length,
      originalname: "large",
    }),
    /16 megapixels/,
  );
});
