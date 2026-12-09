import { Router } from 'express';
import { body, param } from 'express-validator';
import { getCart, addItem, updateItem, removeItem, clearCart, mergeCart } from '../controllers/cartController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(protect); // every cart route requires login

const itemId = param('itemId').isMongoId().withMessage('Invalid cart item id');
const qty = (chain) => chain.isInt({ min: 1, max: 99 }).withMessage('Quantity must be a whole number between 1 and 99').toInt();

router.get('/', getCart);
router.post(
  '/items',
  body('productId').isMongoId().withMessage('Invalid product id'),
  qty(body('quantity').optional()),
  validate,
  addItem
);
router.post(
  '/merge',
  body('items').isArray({ min: 1, max: 50 }).withMessage('items must be an array (max 50)'),
  body('items.*.productId').isMongoId().withMessage('Invalid product id'),
  qty(body('items.*.quantity')),
  validate,
  mergeCart
);
router.patch('/items/:itemId', itemId, qty(body('quantity')), validate, updateItem);
router.delete('/items/:itemId', itemId, validate, removeItem);
router.delete('/', clearCart);

export default router;
