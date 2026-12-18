const express = require('express');
const multer = require('multer');
const {
  findAvailableCars,
  listCars,
  listFeaturedCars,
  createCar,
  getCar,
  getCarImage,
  updateCar,
  deleteCar,
  listTags,
} = require('../controllers/carController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 1024 * 1024 },
});

// Multer reads the picture into memory. A file over 1MB is rejected here.
const uploadImage = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        message: 'Please choose a JPEG, PNG, or WebP image up to 1MB',
        field: 'image',
      });
    }
    next();
  });
};

// Public
router.get('/available', findAvailableCars);
router.get('/featured', listFeaturedCars);
router.get('/tags', listTags);
router.get('/:id/image', getCarImage);

// Protected
router.get('/', protect, authorize(['staff', 'admin']), listCars);
router.post('/', protect, authorize(['admin']), uploadImage, createCar);
router.get('/:id', protect, authorize(['admin']), getCar);
router.put('/:id', protect, authorize(['admin']), uploadImage, updateCar);
router.delete('/:id', protect, authorize(['admin']), deleteCar);

module.exports = router;
