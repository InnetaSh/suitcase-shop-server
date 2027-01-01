import { Router } from 'express';
import { suitcaseController as defaultSuitcaseController } from '../controllers/suitcaseController.js';
import { authMiddleware, requireRole } from '../middlewares/authMiddleware.js';
import { uploadImageMiddleware, validateUploadedImages } from '../middlewares/uploadMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  uuidParamSchema,
  variantParamsSchema,
  suitcaseQuerySchema,
} from '../validators/commonValidator.js';
import {
  createSuitcaseSchema,
  updateSuitcaseModelSchema,
  addVariantSchema,
  updateVariantSchema,
  updateVariantGallerySchema,
} from '../validators/suitcaseValidator.js';

export function createSuitcaseRouter(controller = defaultSuitcaseController) {
  const router = Router();

  router.get('/', validate(suitcaseQuerySchema, 'query'), controller.getSuitcases);
  router.get('/recommendations', controller.getRecommendations);
  router.get('/:id', validate(uuidParamSchema, 'params'), controller.getSuitcaseById);

  router.post(
    '/',
    authMiddleware,
    requireRole('ADMIN'),
    uploadImageMiddleware.single('image'),
    validateUploadedImages,
    validate(createSuitcaseSchema),
    controller.createSuitcase,
  );

  router.patch(
    '/:id',
    authMiddleware,
    requireRole('ADMIN'),
    validate(uuidParamSchema, 'params'),
    uploadImageMiddleware.single('image'),
    validateUploadedImages,
    validate(updateSuitcaseModelSchema),
    controller.updateSuitcaseModel,
  );

  router.delete(
    '/:id',
    authMiddleware,
    requireRole('ADMIN'),
    validate(uuidParamSchema, 'params'),
    controller.deleteSuitcase,
  );

  router.post(
    '/:id/variants',
    authMiddleware,
    requireRole('ADMIN'),
    validate(uuidParamSchema, 'params'),
    uploadImageMiddleware.single('image'),
    validateUploadedImages,
    validate(addVariantSchema),
    controller.addVariant,
  );

  router.patch(
    '/:id/variants/:variantId',
    authMiddleware,
    requireRole('ADMIN'),
    validate(variantParamsSchema, 'params'),
    uploadImageMiddleware.single('image'),
    validateUploadedImages,
    validate(updateVariantSchema),
    controller.updateVariant,
  );

  router.patch(
    '/:id/variants/:variantId/gallery',
    authMiddleware,
    requireRole('ADMIN'),
    validate(variantParamsSchema, 'params'),
    uploadImageMiddleware.array('files', 10),
    validateUploadedImages,
    validate(updateVariantGallerySchema),
    controller.updateVariantGallery,
  );

  router.delete(
    '/:id/variants/:variantId',
    authMiddleware,
    requireRole('ADMIN'),
    validate(variantParamsSchema, 'params'),
    controller.deleteVariant,
  );

  return router;
}

export default createSuitcaseRouter();
