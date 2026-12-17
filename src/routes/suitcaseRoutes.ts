import { Router } from 'express';
import { suitcaseController } from '../controllers/suitcaseController.js';
import { authMiddleware, requireRole } from '../middlewares/authMiddleware.js';
import { uploadImageMiddleware } from '../middlewares/uploadMiddleware.js';

const router = Router();

router.get('/', suitcaseController.getSuitcases);
router.get('/:id', suitcaseController.getSuitcaseById);

router.post(
  '/',
  authMiddleware,
  requireRole('ADMIN'),
  uploadImageMiddleware.single('image'),
  suitcaseController.createSuitcase
);

router.patch(
  '/:id',
  authMiddleware,
  requireRole('ADMIN'),
  uploadImageMiddleware.single('image'),
  suitcaseController.updateSuitcaseModel
);

router.delete(
  '/:id',
  authMiddleware,
  requireRole('ADMIN'),
  suitcaseController.deleteSuitcase
);

router.post(
  '/:id/variants',
  authMiddleware,
  requireRole('ADMIN'),
  uploadImageMiddleware.single('image'),
  suitcaseController.addVariant
);

router.patch(
  '/:id/variants/:variantId',
  authMiddleware,
  requireRole('ADMIN'),
  uploadImageMiddleware.single('image'),
  suitcaseController.updateVariant
);

router.patch(
  '/:id/variants/:variantId/gallery',
  authMiddleware,
  requireRole('ADMIN'),
  uploadImageMiddleware.array('files', 10),
  suitcaseController.updateVariantGallery
);

router.delete(
  '/:id/variants/:variantId',
  authMiddleware,
  requireRole('ADMIN'),
  suitcaseController.deleteVariant
);

export default router;