import { Router } from 'express';
import { param } from 'express-validator';
import { myOrders, getOrder, getOrderBySession } from '../controllers/orderController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(protect);

router.get('/my-orders', myOrders);
router.get('/session/:sessionId', param('sessionId').isString().matches(/^cs_(test|live)_[A-Za-z0-9]+$/).withMessage('Invalid session id'), validate, getOrderBySession);
router.get('/:id', param('id').isMongoId().withMessage('Invalid order id'), validate, getOrder);

export default router;
