import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { fileTypeFromBuffer } from 'file-type';
import { BadRequestException } from '../errors/BadRequestException.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export const uploadImageMiddleware = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new BadRequestException('Unsupported image MIME type'));
    }
    cb(null, true);
  },
});

function collectFiles(req: Request): Express.Multer.File[] {
  const files: Express.Multer.File[] = [];

  if (req.file) {
    files.push(req.file);
  }

  if (Array.isArray(req.files)) {
    files.push(...req.files);
  } else if (req.files && typeof req.files === 'object') {
    for (const group of Object.values(req.files)) {
      files.push(...group);
    }
  }

  return files;
}

export const validateUploadedImages = async (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  try {
    const files = collectFiles(req);

    for (const file of files) {
      if (!file.buffer || file.buffer.length === 0) {
        return next(new BadRequestException('Uploaded file is empty'));
      }

      const detected = await fileTypeFromBuffer(file.buffer);
      if (!detected || !ALLOWED_MIME_TYPES.has(detected.mime)) {
        return next(
          new BadRequestException(
            `Invalid file signature for "${file.originalname}". Allowed types: JPEG, PNG, WebP, AVIF`
          )
        );
      }
    }

    next();
  } catch (error) {
    next(error);
  }
};