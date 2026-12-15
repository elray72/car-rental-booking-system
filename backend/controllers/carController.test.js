const { expect } = require('chai');
const mongoose = require('mongoose');
const sinon = require('sinon');

const {
  listCars,
  getCar,
  createCar,
  updateCar,
  listTags,
  findAvailableCars,
} = require('../controllers/carController');
const Booking = require('../models/Booking');
const Car = require('../models/Car');
const Location = require('../models/Location');

const carId = 'test-car-id';
const locationId = 'test-location-id';

const testCar = {
  nickname: 'Sunny',
  rego: 'abc123',
  make: 'Toyota',
  model: 'Corolla',
  year: 2020,
  color: 'White',
  dailyRate: 50,
  location: locationId,
  tags: ['small'],
  status: 'Active',
};

const savedCar = {
  nickname: 'Sunny',
  rego: 'ABC123',
  make: 'Toyota',
  model: 'Corolla',
  year: 2020,
  color: 'White',
  dailyRate: 50,
  location: locationId,
  tags: ['small'],
  status: 'Active',
};

describe('Car controller', () => {
  let sandbox;
  let req;
  let res;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    sandbox.stub(mongoose.Types.ObjectId, 'isValid').callsFake((id) => {
      return id === carId || id === locationId;
    });

    req = {
      body: { ...testCar },
      params: { id: carId },
    };

    res = {
      status: sinon.stub().returnsThis(),
      json: sinon.stub(),
    };
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('When finding available cars', () => {
    it('should leave out cars that still have a confirmed booking', async () => {
      req.query = { location: 'bne', start: '2026-12-20', end: '2026-12-23' };
      sandbox.stub(Location, 'findOne').resolves({ _id: locationId, code: 'BNE' });

      const select = sandbox.stub().resolves([{ _id: carId }]);
      const sort = sandbox.stub().resolves([{ _id: 'free-car', make: 'Toyota' }]);
      const populate = sandbox.stub().returns({ sort });
      const findCars = sandbox.stub(Car, 'find');
      findCars.onFirstCall().returns({ select });
      findCars.onSecondCall().returns({ populate });

      const distinct = sandbox.stub().resolves([carId]);
      sandbox.stub(Booking, 'find').returns({ distinct });

      await findAvailableCars(req, res);

      expect(Booking.find.firstCall.args[0].status).to.equal('Confirmed');
      expect(findCars.secondCall.args[0]._id.$nin).to.deep.equal([carId]);
      expect(res.json.calledWith([{ _id: 'free-car', make: 'Toyota' }])).to.be.true;
    });
  });

  describe('When listing cars', () => {
    it('should return the cars', async () => {
      const sort = sandbox.stub().resolves([savedCar]);
      const populate = sandbox.stub().returns({ sort });
      sandbox.stub(Car, 'find').returns({ populate });

      await listCars(req, res);

      expect(populate.calledWith('location', 'code name')).to.be.true;
      expect(sort.calledWith({ make: 1, model: 1 })).to.be.true;
      expect(res.json.calledWith([savedCar])).to.be.true;
    });
  });

  describe('When listing tags', () => {
    it('should return the car tags', () => {
      listTags(req, res);

      const tags = res.json.firstCall.args[0];
      expect(tags).to.include('small');
      expect(tags).to.include('featured');
    });
  });

  describe('When creating a car', () => {
    it('should create a car', async () => {
      const car = { ...savedCar, populate: sandbox.stub().resolves() };
      sandbox.stub(Location, 'findById').resolves({ _id: locationId });
      sandbox.stub(Car, 'findOne').resolves(null);
      sandbox.stub(Car, 'create').resolves(car);

      await createCar(req, res);

      expect(Car.create.calledWith(savedCar)).to.be.true;
      expect(res.status.calledWith(201)).to.be.true;
      expect(res.json.calledWith(car)).to.be.true;
    });

    it('should return 400 if required fields are missing', async () => {
      req.body = {};

      await createCar(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(
        res.json.calledWith({
          message: 'Please enter a valid value for Nickname, Rego, Make, Model, and Colour fields',
        }),
      ).to.be.true;
    });

    it('should return 400 if the year is invalid', async () => {
      req.body.year = 'nope';

      await createCar(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Please enter a valid year', field: 'year' })).to.be
        .true;
    });

    it('should return 400 if the location is not found', async () => {
      sandbox.stub(Location, 'findById').resolves(null);

      await createCar(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Location not found', field: 'location' })).to.be.true;
    });

    it('should return 400 if the rego already exists', async () => {
      sandbox.stub(Location, 'findById').resolves({ _id: locationId });
      sandbox.stub(Car, 'findOne').resolves({ rego: 'ABC123' });

      await createCar(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(
        res.json.calledWith({
          message: 'A car with this rego already exists',
          field: 'rego',
          value: 'ABC123',
        }),
      ).to.be.true;
    });
  });

  describe('When getting a car', () => {
    it('should return the car', async () => {
      const populate = sandbox.stub().resolves(savedCar);
      sandbox.stub(Car, 'findById').returns({ populate });

      await getCar(req, res);

      expect(Car.findById.calledWith(carId)).to.be.true;
      expect(res.json.calledWith(savedCar)).to.be.true;
    });

    it('should return 400 if the id is invalid', async () => {
      req.params.id = 'not-an-id';

      await getCar(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Invalid car id' })).to.be.true;
    });

    it('should return 404 if the car is not found', async () => {
      sandbox.stub(Car, 'findById').returns({
        populate: sandbox.stub().resolves(null),
      });

      await getCar(req, res);

      expect(res.status.calledWith(404)).to.be.true;
      expect(res.json.calledWith({ message: 'Car not found' })).to.be.true;
    });
  });

  describe('When updating a car', () => {
    it('should update the car', async () => {
      const car = {
        id: carId,
        ...savedCar,
      };
      car.save = sandbox.stub().resolves(car);
      car.populate = sandbox.stub().resolves();
      sandbox.stub(Location, 'findById').resolves({ _id: locationId });
      sandbox.stub(Car, 'findById').resolves(car);
      sandbox.stub(Car, 'findOne').resolves(car);

      req.body = {
        ...testCar,
        nickname: '  City Runabout  ',
        rego: ' xyz789 ',
      };

      await updateCar(req, res);

      expect(car.nickname).to.equal('City Runabout');
      expect(car.rego).to.equal('XYZ789');
      expect(car.save.calledOnce).to.be.true;
      expect(res.json.calledWith(car)).to.be.true;
    });

    it('should return 400 if the id is invalid', async () => {
      req.params.id = 'not-an-id';

      await updateCar(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Invalid car id' })).to.be.true;
    });

    it('should return 404 if the car is not found', async () => {
      sandbox.stub(Location, 'findById').resolves({ _id: locationId });
      sandbox.stub(Car, 'findById').resolves(null);

      await updateCar(req, res);

      expect(res.status.calledWith(404)).to.be.true;
      expect(res.json.calledWith({ message: 'Car not found' })).to.be.true;
    });

    it('should return 400 if the rego already exists', async () => {
      const car = {
        id: carId,
        ...savedCar,
        save: sandbox.stub(),
      };
      sandbox.stub(Location, 'findById').resolves({ _id: locationId });
      sandbox.stub(Car, 'findById').resolves(car);
      sandbox.stub(Car, 'findOne').resolves({ id: 'another-id', rego: 'XYZ789' });

      req.body.rego = 'XYZ789';

      await updateCar(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(
        res.json.calledWith({
          message: 'A car with this rego already exists',
          field: 'rego',
          value: 'XYZ789',
        }),
      ).to.be.true;
      expect(car.save.called).to.be.false;
    });
  });
});
