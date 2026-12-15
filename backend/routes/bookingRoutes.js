const express = require('express');

const {
  createBooking,
  getMyBookings,
  getBooking,
  cancelBooking,
  updateBooking,
  getAllBookings,
} = require('../controllers/bookingController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/', protect, createBooking);
router.get('/', protect, getMyBookings);
router.get('/all', protect, authorize(['admin', 'staff']), getAllBookings);
router.get('/:id', protect, getBooking);
router.patch('/:id', protect, updateBooking);
router.patch('/:id/cancel', protect, cancelBooking);

module.exports = router;
