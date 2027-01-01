import { env } from '../config/env.js';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import path from 'node:path';
import crypto from 'node:crypto';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
});

export interface UploadableFile {
  buffer: Buffer;
  originalname: string;
  size: number;
}

export const cloudinaryService = {
  async uploadImage(
    file: UploadableFile | null | undefined,
    folderName: string,
  ): Promise<string | null> {
    if (!file || !file.buffer || file.size === 0) {
      return null;
    }

    const uniqueId = crypto.randomUUID();
    const folder = `suitcases/${folderName}`;

    return new Promise<string | null>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: uniqueId,
          overwrite: true,
          resource_type: 'image',
        },
        (error, result: UploadApiResponse | undefined) => {
          if (error) {
            return reject(error);
          }
          resolve(result?.secure_url ?? null);
        },
      );

      uploadStream.end(file.buffer);
    });
  },

  async deleteImage(imageUrl: string | null | undefined): Promise<void> {
    if (!imageUrl || !imageUrl.trim()) {
      return;
    }

    const publicId = extractPublicIdFromUrl(imageUrl);
    if (!publicId) {
      return;
    }

    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
    });
  },
};

function extractPublicIdFromUrl(url: string): string {
  try {
    const parsedUrl = new URL(url);
    const segments = parsedUrl.pathname.split('/').filter(Boolean);

    const uploadIndex = segments.indexOf('upload');
    if (uploadIndex === -1 || uploadIndex >= segments.length - 1) {
      return '';
    }

    const pathSegments = segments.slice(uploadIndex + 1);

    if (pathSegments.length > 0 && /^v\d+$/.test(pathSegments[0])) {
      pathSegments.shift();
    }

    if (pathSegments.length === 0) {
      return '';
    }

    const fullPath = pathSegments.join('/');
    const ext = path.extname(fullPath);

    return ext ? fullPath.slice(0, -ext.length) : fullPath;
  } catch {
    return '';
  }
}
