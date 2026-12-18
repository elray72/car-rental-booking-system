const { expect } = require('chai');
const sinon = require('sinon');

const {
  cancelBooking,
  createBooking,
  getAllBookings,
  getBooking,
  getMyBookings,
  updateBooking,
} = require('../controllers/bookingController');
const Booking = require('../models/Booking');
const Car = require('../models/Car');
const User = require('../models/User');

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

    it('should return the booking when the user is staff', async () => {
      req.user.role = 'staff';
      const booking = { _id: bookingId, owner: 'someone-else' };
      const populate = sandbox.stub().resolves(booking);
      sandbox.stub(Booking, 'findById').returns({ populate });

      await getBooking(req, res);

      expect(res.json.calledWith(booking)).to.be.true;
    });
  });

  describe('When listing all bookings', () => {
    const chainResult = (bookings) => {
      const populateCar = sandbox.stub().resolves(bookings);
      const populateOwner = sandbox.stub().returns({ populate: populateCar });
      const limit = sandbox.stub().returns({ populate: populateOwner });
      const skip = sandbox.stub().returns({ limit });
      const sort = sandbox.stub().returns({ skip });
      return { sort, skip };
    };

    it('should return bookings sorted by pickup date, newest first', async () => {
      const startDate = new Date();
      startDate.setUTCDate(startDate.getUTCDate() + 10);
      startDate.setUTCHours(0, 0, 0, 0);
      const endDate = new Date(startDate);
      endDate.setUTCDate(endDate.getUTCDate() + 3);
      const bookings = [
        {
          _id: bookingId,
          reference: 'BK-ABC123',
          status: 'Confirmed',
          startDate,
          endDate,
          car: { dailyRate: 50 },
        },
      ];
      sandbox.stub(Booking, 'countDocuments').resolves(1);
      const chain = chainResult(bookings);
      sandbox.stub(Booking, 'find').returns(chain);

      req.query = {};
      await getAllBookings(req, res);

      expect(chain.sort.calledWith({ startDate: -1 })).to.be.true;
      expect(res.json.firstCall.args[0].bookings[0]).to.include({
        reference: 'BK-ABC123',
        listStatus: 'upcoming',
        price: 150,
      });
      expect(res.json.firstCall.args[0].page).to.equal(1);
    });

    it('should filter bookings by location', async () => {
      const locationId = '507f1f77bcf86cd799439011';
      sandbox.stub(Car, 'find').returns({
        select: sandbox.stub().resolves([{ _id: carId }]),
      });
      sandbox.stub(Booking, 'countDocuments').resolves(0);
      sandbox.stub(Booking, 'find').returns(chainResult([]));

      req.query = { location: locationId };
      await getAllBookings(req, res);

      expect(Car.find.calledWith({ location: locationId })).to.be.true;
      expect(Booking.find.firstCall.args[0].car.$in).to.deep.equal([carId]);
    });

    it('should filter bookings by pickup date', async () => {
      sandbox.stub(Booking, 'countDocuments').resolves(0);
      sandbox.stub(Booking, 'find').returns(chainResult([]));

      req.query = { from: '2026-12-01', to: '2026-12-31' };
      await getAllBookings(req, res);

      const filter = Booking.find.firstCall.args[0];
      expect(filter.$and[0].startDate.$gte).to.deep.equal(new Date('2026-12-01'));
      expect(filter.$and[1].startDate.$lte).to.deep.equal(new Date('2026-12-31'));
    });

    it('should return 400 when the date filter is invalid', async () => {
      req.query = { from: 'not-a-date' };

      await getAllBookings(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Please enter a valid date range' })).to.be.true;
    });

    it('should return an empty list when the location id is invalid', async () => {
      req.query = { location: 'not-a-location' };

      await getAllBookings(req, res);

      expect(res.json.calledWith({ bookings: [], page: 1, totalPages: 1, total: 0 })).to.be.true;
    });

    it('should filter upcoming bookings', async () => {
      sandbox.stub(Booking, 'countDocuments').resolves(0);
      sandbox.stub(Booking, 'find').returns(chainResult([]));

      req.query = { status: 'upcoming' };
      await getAllBookings(req, res);

      const filter = Booking.find.firstCall.args[0];
      expect(filter.status).to.equal('Confirmed');
      expect(filter.$and[0].startDate.$gt).to.be.instanceOf(Date);
    });

    it('should return the second page', async () => {
      sandbox.stub(Booking, 'countDocuments').resolves(25);
      const chain = chainResult([]);
      sandbox.stub(Booking, 'find').returns(chain);

      req.query = { page: '2' };
      await getAllBookings(req, res);

      expect(chain.skip.calledWith(20)).to.be.true;
      expect(res.json.firstCall.args[0]).to.include({ page: 2, totalPages: 2, total: 25 });
    });

    it('should ignore a blank search', async () => {
      sandbox.stub(Booking, 'countDocuments').resolves(0);
      sandbox.stub(Booking, 'find').returns(chainResult([]));

      req.query = { search: '   ' };
      await getAllBookings(req, res);

      expect(Booking.find.firstCall.args[0].$and).to.equal(undefined);
    });

    it('should filter cancelled bookings', async () => {
      sandbox.stub(Booking, 'countDocuments').resolves(0);
      sandbox.stub(Booking, 'find').returns(chainResult([]));

      req.query = { status: 'cancelled' };
      await getAllBookings(req, res);

      expect(Booking.find.firstCall.args[0]).to.include({ status: 'Cancelled' });
    });

    it('should search by customer name or booking reference', async () => {
      sandbox.stub(User, 'find').returns({
        select: sandbox.stub().resolves([{ _id: userId }]),
      });
      sandbox.stub(Booking, 'countDocuments').resolves(0);
      sandbox.stub(Booking, 'find').returns(chainResult([]));

      req.query = { search: 'BK-ABC' };
      await getAllBookings(req, res);

      const filter = Booking.find.firstCall.args[0];
      expect(filter.$and[0].$or[0].owner.$in).to.deep.equal([userId]);
      expect(filter.$and[0].$or[1].reference.$regex).to.equal('BK-ABC');
    });
  });

  describe('When updating a booking', () => {
    const confirmedBooking = () => ({
      _id: bookingId,
      owner: 'someone-else',
      status: 'Confirmed',
      car: carId,
      save: sandbox.stub().resolves(),
      populate: sandbox.stub().resolvesThis(),
    });

    it('should let staff change the dates and car', async () => {
      req.user.role = 'staff';
      const booking = confirmedBooking();
      sandbox.stub(Booking, 'findById').resolves(booking);
      sandbox.stub(Car, 'findOne').resolves(activeCar);
      sandbox.stub(Booking, 'findOne').resolves(null);

      await updateBooking(req, res);

      expect(booking.save.calledOnce).to.be.true;
      expect(booking.car).to.equal(carId);
      expect(res.json.calledWith(booking)).to.be.true;
    });

    it('should let an admin change another customers booking', async () => {
      req.user.role = 'admin';
      const booking = confirmedBooking();
      sandbox.stub(Booking, 'findById').resolves(booking);
      sandbox.stub(Car, 'findOne').resolves(activeCar);
      sandbox.stub(Booking, 'findOne').resolves(null);

      await updateBooking(req, res);

      expect(res.json.calledWith(booking)).to.be.true;
    });

    it('should return 404 when a customer changes another customers booking', async () => {
      req.user.role = 'customer';
      sandbox.stub(Booking, 'findById').resolves(confirmedBooking());

      await updateBooking(req, res);

      expect(res.status.calledWith(404)).to.be.true;
      expect(res.json.calledWith({ message: 'Booking not found' })).to.be.true;
    });

    it('should return 400 when the dates are invalid', async () => {
      req.body.startDate = '2026-12-23';
      req.body.endDate = '2026-12-20';

      await updateBooking(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Return date must be on or after the pickup date' })).to
        .be.true;
    });

    it('should return 400 when the car is missing', async () => {
      req.body.car = '';

      await updateBooking(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'A valid car is required to create a booking' })).to.be
        .true;
    });

    it('should reject a change that double books the car', async () => {
      req.user.role = 'staff';
      const booking = confirmedBooking();
      sandbox.stub(Booking, 'findById').resolves(booking);
      sandbox.stub(Car, 'findOne').resolves(activeCar);
      sandbox.stub(Booking, 'findOne').resolves({ _id: 'other-booking', status: 'Confirmed' });

      await updateBooking(req, res);

      expect(res.status.calledWith(409)).to.be.true;
      expect(res.json.calledWith({ message: 'This car is not available on the selected dates' })).to
        .be.true;
      expect(booking.save.called).to.be.false;
    });

    it('should ignore cancelled bookings when checking for a double booking', async () => {
      req.user.role = 'staff';
      const booking = confirmedBooking();
      sandbox.stub(Booking, 'findById').resolves(booking);
      sandbox.stub(Car, 'findOne').resolves(activeCar);
      sandbox.stub(Booking, 'findOne').resolves(null);

      await updateBooking(req, res);

      expect(Booking.findOne.firstCall.args[0].status).to.equal('Confirmed');
      expect(booking.save.calledOnce).to.be.true;
    });
  });

  describe('When cancelling a booking', () => {
    it('should let staff cancel another customers booking', async () => {
      req.user.role = 'staff';
      const booking = {
        _id: bookingId,
        owner: 'someone-else',
        status: 'Confirmed',
        save: sandbox.stub().resolves(),
        populate: sandbox.stub().resolvesThis(),
      };
      sandbox.stub(Booking, 'findById').resolves(booking);

      await cancelBooking(req, res);

      expect(booking.status).to.equal('Cancelled');
      expect(res.json.calledWith(booking)).to.be.true;
    });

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
