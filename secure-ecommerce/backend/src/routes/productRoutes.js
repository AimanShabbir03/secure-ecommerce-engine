import { Router } from 'express';
import { body, param } from 'express-validator';
import { listProducts, listCategories, getProduct, createProduct, updateProduct, deleteProduct } from '../controllers/productController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
const idRule = param('id').isMongoId().withMessage('Invalid product id');

// Same rules for create (all required) and update (all optional).
const productRules = (isUpdate) => {
  const opt = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    opt(body('name').isString().trim().isLength({ min: 2, max: 120 })).withMessage('Name must be 2-120 characters'),
    opt(body('description').isString().trim().isLength({ min: 1, max: 2000 })).withMessage('Description is required (max 2000 characters)'),
    opt(body('price').isFloat({ min: 0.01, max: 1000000 })).withMessage('Price must be between 0.01 and 1,000,000').toFloat(),
    opt(body('image').isString().trim().isURL({ protocols: ['http', 'https'], require_protocol: true })).withMessage('Image must be a valid http(s) URL'),
    opt(body('category').isString().trim().isLength({ min: 2, max: 50 })).withMessage('Category must be 2-50 characters'),
    opt(body('stock').isInt({ min: 0, max: 1000000 })).withMessage('Stock must be a whole number >= 0').toInt(),
  ];
};

router.get('/', listProducts);
router.get('/categories', listCategories);
router.get('/:id', idRule, validate, getProduct);

// Admin only
router.post('/', protect, restrictTo('admin'), productRules(false), validate, createProduct);
router.put('/:id', protect, restrictTo('admin'), idRule, productRules(true), validate, updateProduct);
router.delete('/:id', protect, restrictTo('admin'), idRule, validate, deleteProduct);

export default router;
