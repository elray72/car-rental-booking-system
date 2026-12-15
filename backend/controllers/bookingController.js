const mongoose = require('mongoose');

const { parseDateRange, parseDay } = require('../common/dates');
const Booking = require('../models/Booking');
const Car = require('../models/Car');
const User = require('../models/User');

const PAGE_SIZE = 10;

// Confirmed bookings are upcoming, active or completed based on today's date.
const listStatus = (booking) => {
  if (booking.status === 'Cancelled') return 'cancelled';

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const start = new Date(booking.startDate);
  const end = new Date(booking.endDate);

  if (start > today) return 'upcoming';
  if (end < today) return 'completed';
  return 'active';
};

const rentalDays = (startDate, endDate) => {
  const msPerDay = 1000 * 60 * 60 * 24;
  const days = Math.round((new Date(endDate) - new Date(startDate)) / msPerDay);
  return days > 0 ? days : 1;
};

const makeReference = () => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let reference = 'BK-';
  for (let i = 0; i < 6; i += 1) {
    reference += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return reference;
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const sameId = (left, right) => String(left?._id || left) === String(right?._id || right);

const canAccessBooking = (booking, user) => {
  if (sameId(booking.owner, user._id)) return true;
  return user.role === 'admin' || user.role === 'staff';
};

const createBooking = async (req, res) => {
  const carId = req.body.car;
  if (!carId || !mongoose.Types.ObjectId.isValid(carId)) {
    return res.status(400).json({ message: 'A valid car is required to create a booking' });
  }

  const dates = parseDateRange(req.body.startDate, req.body.endDate);
  if (dates.error) return res.status(400).json({ message: dates.error });

  try {
    const car = await Car.findOne({ _id: carId, status: 'Active' });
    if (!car) return res.status(404).json({ message: 'Car not found' });

    const existingBooking = await Booking.findOne({
      car: carId,
      status: 'Confirmed',
      startDate: { $lte: dates.endDate },
      endDate: { $gte: dates.startDate },
    });

    if (existingBooking) {
      return res.status(409).json({
        message: 'This car is not available for the selected dates',
      });
    }

    const booking = await Booking.create({
      reference: makeReference(),
      owner: req.user._id,
      car: carId,
      startDate: dates.startDate,
      endDate: dates.endDate,
      status: 'Confirmed',
    });

    await booking.populate({
      path: 'car',
      populate: {
        path: 'location',
        select: 'code name',
      },
    });

    res.status(201).json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'car',
        populate: { path: 'location', select: 'code name' },
      });

    res.json(bookings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getBooking = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid booking id' });
  }

  try {
    const booking = await Booking.findById(id).populate([
      {
        path: 'car',
        populate: { path: 'location', select: 'code name' },
      },
      { path: 'owner', select: 'name email' },
    ]);

    if (!booking || !canAccessBooking(booking, req.user)) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    res.json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateBooking = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid booking id' });
  }

  const carId = req.body.car;
  if (!carId || !mongoose.Types.ObjectId.isValid(carId)) {
    return res.status(400).json({ message: 'A valid car is required to create a booking' });
  }

  const dates = parseDateRange(req.body.startDate, req.body.endDate);
  if (dates.error) return res.status(400).json({ message: dates.error });

  try {
    const booking = await Booking.findById(id);
    if (!booking || !canAccessBooking(booking, req.user)) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(409).json({ message: 'Booking is already cancelled' });
    }

    const car = await Car.findOne({ _id: carId, status: 'Active' });
    if (!car) return res.status(404).json({ message: 'Car not found' });

    const overlappingBooking = await Booking.findOne({
      _id: { $ne: booking._id },
      car: carId,
      status: 'Confirmed',
      startDate: { $lte: dates.endDate },
      endDate: { $gte: dates.startDate },
    });

    if (overlappingBooking) {
      return res.status(409).json({
        message: 'This car is not available on the selected dates',
      });
    }

    booking.car = carId;
    booking.startDate = dates.startDate;
    booking.endDate = dates.endDate;
    await booking.save();
    await booking.populate({
      path: 'car',
      populate: { path: 'location', select: 'code name' },
    });

    res.json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const cancelBooking = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid booking id' });
  }

  try {
    const booking = await Booking.findById(id);
    if (!booking || !canAccessBooking(booking, req.user)) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (booking.status === 'Cancelled') {
      return res.status(409).json({ message: 'Booking is already cancelled' });
    }

    booking.status = 'Cancelled';
    await booking.save();
    await booking.populate({
      path: 'car',
      populate: { path: 'location', select: 'code name' },
    });

    res.json(booking);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getAllBookings = async (req, res) => {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const filter = {};
  const and = [];

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  if (req.query.status === 'cancelled') {
    filter.status = 'Cancelled';
  } else if (req.query.status === 'upcoming') {
    filter.status = 'Confirmed';
    and.push({ startDate: { $gt: today } });
  } else if (req.query.status === 'active') {
    filter.status = 'Confirmed';
    and.push({ startDate: { $lte: today } });
    and.push({ endDate: { $gte: today } });
  } else if (req.query.status === 'completed') {
    filter.status = 'Confirmed';
    and.push({ endDate: { $lt: today } });
  }

  if (req.query.from) {
    const from = parseDay(req.query.from);
    if (!from.isValid) return res.status(400).json({ message: 'Please enter a valid date range' });
    and.push({ startDate: { $gte: from.toJSDate() } });
  }
  if (req.query.to) {
    const to = parseDay(req.query.to);
    if (!to.isValid) return res.status(400).json({ message: 'Please enter a valid date range' });
    and.push({ startDate: { $lte: to.toJSDate() } });
  }

  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  try {
    if (req.query.location) {
      if (!mongoose.Types.ObjectId.isValid(req.query.location)) {
        return res.json({ bookings: [], page, totalPages: 1, total: 0 });
      }
      const cars = await Car.find({ location: req.query.location }).select('_id');
      filter.car = { $in: cars.map((car) => car._id) };
    }

    if (search) {
      const customers = await User.find({
        name: { $regex: escapeRegex(search), $options: 'i' },
      }).select('_id');
      and.push({
        $or: [
          { owner: { $in: customers.map((customer) => customer._id) } },
          { reference: { $regex: escapeRegex(search), $options: 'i' } },
        ],
      });
    }

    if (and.length > 0) filter.$and = and;

    const total = await Booking.countDocuments(filter);
    const bookings = await Booking.find(filter)
      .sort({ startDate: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate('owner', 'name email')
      .populate({
        path: 'car',
        populate: { path: 'location', select: 'code name' },
      });

    const items = bookings.map((booking) => {
      const item = booking.toObject ? booking.toObject() : booking;
      return {
        ...item,
        listStatus: listStatus(item),
        price: (item.car?.dailyRate || 0) * rentalDays(item.startDate, item.endDate),
      };
    });

    res.json({
      bookings: items,
      page,
      totalPages: Math.ceil(total / PAGE_SIZE) || 1,
      total,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getBooking,
  updateBooking,
  cancelBooking,
  getAllBookings,
};
