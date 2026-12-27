import { Router } from 'express';
import { authController as defaultUserController } from '../controllers/authController.js';
import { validate } from '../middlewares/validateMiddleware.js';
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
} from '../validators/authValidator.js';
import { authLimiter, refreshLimiter } from '../middlewares/rateLimiter.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';

export function createAuthRouter(controller = defaultUserController) {
  const router = Router();

  router.post(
    '/register',
    authLimiter,
    validate(registerSchema),
    controller.register
  );
  router.post(
    '/login',
    authLimiter,
    validate(loginSchema),
    controller.login
  );
  router.post('/refresh', refreshLimiter, controller.refresh);
  router.post('/logout', controller.logout);

  router.patch(
    '/me',
    authMiddleware,
    validate(updateProfileSchema),
    controller.updateMe
  );

  router.get('/me', authMiddleware, controller.getMe);

  return router;
}

export default createAuthRouter();