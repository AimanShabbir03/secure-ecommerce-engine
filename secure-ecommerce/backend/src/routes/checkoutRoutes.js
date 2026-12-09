import { Router } from 'express';
import { body } from 'express-validator';
import { createCheckoutSession } from '../controllers/checkoutController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const text = (field, label, min, max) =>
  body(`shippingAddress.${field}`).isString().trim().isLength({ min, max }).withMessage(`${label} must be ${min}-${max} characters`);

router.post(
  '/create-session',
  protect,
  body('shippingAddress').isObject().withMessage('Shipping address is required'),
  text('fullName', 'Full name', 2, 100),
  text('line1', 'Address line 1', 3, 150),
  body('shippingAddress.line2').optional({ values: 'falsy' }).isString().trim().isLength({ max: 150 }),
  text('city', 'City', 2, 80),
  body('shippingAddress.state').optional({ values: 'falsy' }).isString().trim().isLength({ max: 80 }),
  text('postalCode', 'Postal code', 3, 12),
  body('shippingAddress.country').isString().trim().isLength({ min: 2, max: 2 }).isAlpha().withMessage('Country must be a 2-letter code (e.g. US, PK)'),
  body('shippingAddress.phone').optional({ values: 'falsy' }).isString().trim().matches(/^[+\d][\d\s-]{5,19}$/).withMessage('Enter a valid phone number'),
  validate,
  createCheckoutSession
);

export default router;
