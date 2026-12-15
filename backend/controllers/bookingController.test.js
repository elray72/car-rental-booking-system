const { expect } = require('chai');
const sinon = require('sinon');

const {
  cancelBooking,
  createBooking,
  getBooking,
  getMyBookings,
} = require('../controllers/bookingController');
const Booking = require('../models/Booking');
const Car = require('../models/Car');

const userId = 'test-user-id';
const carId = 'test-car-id1';
const bookingId = 'test-book-id';

const activeCar = {
  _id: carId,
  status: 'Active',
  make: 'Toyota',
  model: 'Corolla',
};

describe('Booking controller', () => {
  let sandbox;
  let req;
  let res;

  beforeEach(() => {
    sandbox = sinon.createSandbox();

    req = {
      user: { _id: userId },
      body: {
        car: carId,
        startDate: '2026-12-20',
        endDate: '2026-12-23',
      },
      params: { id: bookingId },
    };

    res = {
      status: sinon.stub().returnsThis(),
      json: sinon.stub(),
    };
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('When creating a booking', () => {
    it('should confirm a booking for an available car', async () => {
      const booking = {
        owner: userId,
        car: carId,
        status: 'Confirmed',
        populate: sinon.stub().resolvesThis(),
      };
      sandbox.stub(Car, 'findOne').resolves(activeCar);
      sandbox.stub(Booking, 'findOne').resolves(null);
      sandbox.stub(Booking, 'create').resolves(booking);

      await createBooking(req, res);

      expect(Booking.create.calledOnce).to.be.true;
      expect(Booking.create.firstCall.args[0]).to.include({
        owner: userId,
        car: carId,
        status: 'Confirmed',
      });
      expect(res.status.calledWith(201)).to.be.true;
      expect(res.json.calledWith(booking)).to.be.true;
    });

    it('should return 400 when the car id is invalid', async () => {
      req.body.car = 'not-a-car';

      await createBooking(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'A valid car is required to create a booking' })).to.be
        .true;
    });

    it('should return 400 when the dates are missing', async () => {
      req.body.startDate = '';
      req.body.endDate = '';

      await createBooking(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Pickup and return dates are required' })).to.be.true;
    });

    it('should return 404 when the car is not active', async () => {
      sandbox.stub(Car, 'findOne').resolves(null);

      await createBooking(req, res);

      expect(res.status.calledWith(404)).to.be.true;
      expect(res.json.calledWith({ message: 'Car not found' })).to.be.true;
    });

    it('should return 409 when the car is already booked for those dates', async () => {
      sandbox.stub(Car, 'findOne').resolves(activeCar);
      sandbox.stub(Booking, 'findOne').resolves({ _id: bookingId, status: 'Confirmed' });

      await createBooking(req, res);

      expect(res.status.calledWith(409)).to.be.true;
      expect(res.json.calledWith({ message: 'This car is not available for the selected dates' }))
        .to.be.true;
    });
  });

  describe('When listing my bookings', () => {
    it('should return the signed-in user bookings', async () => {
      const bookings = [{ _id: bookingId, owner: userId }];
      const populate = sandbox.stub().resolves(bookings);
      const sort = sandbox.stub().returns({ populate });
      sandbox.stub(Booking, 'find').returns({ sort });

      await getMyBookings(req, res);

      expect(Booking.find.calledWith({ owner: userId })).to.be.true;
      expect(res.json.calledWith(bookings)).to.be.true;
    });
  });

  describe('When reading a booking', () => {
    it('should return the booking when it belongs to the user', async () => {
      const booking = { _id: bookingId, owner: userId };
      const populate = sandbox.stub().resolves(booking);
      sandbox.stub(Booking, 'findById').returns({ populate });

      await getBooking(req, res);

      expect(res.json.calledWith(booking)).to.be.true;
      expect(res.status.called).to.be.false;
    });

    it('should return 404 when the booking belongs to someone else', async () => {
      const populate = sandbox.stub().resolves({ _id: bookingId, owner: 'someone-else' });
      sandbox.stub(Booking, 'findById').returns({ populate });

      await getBooking(req, res);

      expect(res.status.calledWith(404)).to.be.true;
      expect(res.json.calledWith({ message: 'Booking not found' })).to.be.true;
    });
  });

  describe('When cancelling a booking', () => {
    it('should mark the booking as cancelled', async () => {
      const booking = {
        _id: bookingId,
        owner: userId,
        status: 'Confirmed',
        save: sandbox.stub().resolves(),
        populate: sandbox.stub().resolvesThis(),
      };
      sandbox.stub(Booking, 'findById').resolves(booking);

      await cancelBooking(req, res);

      expect(booking.status).to.equal('Cancelled');
      expect(booking.save.calledOnce).to.be.true;
      expect(res.json.calledWith(booking)).to.be.true;
    });

    it('should return 409 when the booking is already cancelled', async () => {
      sandbox.stub(Booking, 'findById').resolves({
        owner: userId,
        status: 'Cancelled',
      });

      await cancelBooking(req, res);

      expect(res.status.calledWith(409)).to.be.true;
      expect(res.json.calledWith({ message: 'Booking is already cancelled' })).to.be.true;
    });
  });
});
