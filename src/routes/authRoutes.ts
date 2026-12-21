import { Router } from 'express';
import { authController as defaultUserController } from '../controllers/authController.js';
import { authMiddleware } from '../middlewares/authMiddleware.js';
import { validate } from '../middlewares/validateMiddleware.js';
import { registerSchema, loginSchema } from '../validators/authValidator.js';

export function createAuthRouter(controller = defaultUserController) {
    const router = Router();

    router.post('/register', validate(registerSchema), controller.register);
    router.post('/login', validate(loginSchema), controller.login);
    router.post('/refresh', controller.refresh);

    router.post('/logout', authMiddleware, controller.logout);

    return router;
}

export default createAuthRouter();