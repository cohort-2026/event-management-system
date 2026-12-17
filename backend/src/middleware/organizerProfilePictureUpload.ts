import { Request, Response, RequestHandler } from 'express';
import multer from 'multer';

const maxProfilePictureBytes = 5 * 1024 * 1024;
const allowedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxProfilePictureBytes, files: 1 },
  fileFilter: (_req, file, callback) => {
    const extension = file.originalname.slice(file.originalname.lastIndexOf('.')).toLowerCase();
    if (allowedExtensions.has(extension) || allowedMimeTypes.has(file.mimetype)) {
      callback(null, true);
    } else {
      callback(new Error('Choose a JPG, PNG, or WebP image.'));
    }
  },
});

export const parseOrganizerProfilePicture: RequestHandler = (req: Request, res: Response, next) => {
  upload.single('picture')(req, res, error => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ success: false, message: 'Profile pictures must be 5 MB or smaller.' });
      return;
    }
    if (error instanceof multer.MulterError) {
      res.status(400).json({ success: false, message: 'Upload one profile picture at a time.' });
      return;
    }
    res.status(400).json({ success: false, message: 'Choose a JPG, PNG, or WebP image.' });
  });
};
