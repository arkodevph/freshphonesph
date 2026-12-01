import { BadRequestException } from "@nestjs/common";
import sharp from "sharp";
import type { PrivateUpload } from "../storage/private-storage.service";

export const profilePhotoMaxBytes = 5 * 1024 * 1024;

export async function normalizeProfilePhoto(file?: PrivateUpload) {
  if (!file) {
    throw new BadRequestException("Choose a profile picture.");
  }

  if (
    file.size < 1 ||
    file.size > profilePhotoMaxBytes ||
    file.buffer.length > profilePhotoMaxBytes
  ) {
    throw new BadRequestException("Your picture must be 5 MB or smaller.");
  }

  const formats: Record<string, string> = {
    "image/jpeg": "jpeg",
    "image/png": "png",
    "image/webp": "webp",
  };

  if (!formats[file.mimetype]) {
    throw new BadRequestException("Choose a JPG, PNG or WebP picture.");
  }

  try {
    const image = sharp(file.buffer, {
      limitInputPixels: 16_000_000,
      failOn: "warning",
    });

    const metadata = await image.metadata();

    if (
      metadata.format !== formats[file.mimetype] ||
      (metadata.pages ?? 1) > 1
    ) {
      throw new Error("Unsupported image format.");
    }

    // Re-encoding removes original metadata and bounds identity-response size.
    const bytes = await image
      .rotate()
      .resize(256, 256, { fit: "cover" })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82 })
      .toBuffer();

    if (bytes.length > 64 * 1024) {
      throw new Error("Normalized image is too large.");
    }

    return `data:image/jpeg;base64,${bytes.toString("base64")}`;
  } catch {
    throw new BadRequestException(
      "Use a readable JPG, PNG or WebP picture up to 16 megapixels.",
    );
  }
}
