const { expect } = require('chai');
const mongoose = require('mongoose');
const sinon = require('sinon');

const {
  listLocations,
  createLocation,
  getLocation,
  updateLocation,
  deleteLocation,
} = require('../controllers/locationController');
const Location = require('../models/Location');

const locationId = 'test-location-id';

const testLocation = {
  name: 'Brisbane Airport',
  code: 'BNE',
  address: '1 Airport Drive',
};

describe('Location controller', () => {
  let sandbox;
  let req;
  let res;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    sandbox.stub(mongoose.Types.ObjectId, 'isValid').callsFake((id) => id === locationId);

    req = {
      body: { ...testLocation },
      params: { id: locationId },
    };

    res = {
      status: sinon.stub().returnsThis(),
      json: sinon.stub(),
    };
  });

  afterEach(() => {
    sandbox.restore();
  });

  describe('When listing locations', () => {
    it('should return the locations', async () => {
      const sort = sandbox.stub().resolves([testLocation]);
      sandbox.stub(Location, 'find').returns({ sort });

      await listLocations(req, res);

      expect(sort.calledWith({ name: 1 })).to.be.true;
      expect(res.json.calledWith([testLocation])).to.be.true;
    });
  });

  describe('When creating a location', () => {
    it('should create a location', async () => {
      sandbox.stub(Location, 'findOne').resolves(null);
      sandbox.stub(Location, 'create').resolves(testLocation);

      await createLocation(req, res);

      expect(res.status.calledWith(201)).to.be.true;
      expect(res.json.calledWith(testLocation)).to.be.true;
    });

    it('should return 400 if required fields are missing', async () => {
      req.body = { name: 'Brisbane Airport' };

      await createLocation(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'All fields are required' })).to.be.true;
    });

    it('should return 409 if the location already exists', async () => {
      sandbox.stub(Location, 'findOne').resolves(testLocation);

      await createLocation(req, res);

      expect(res.status.calledWith(409)).to.be.true;
      expect(res.json.calledWith({ message: 'Location already exists' })).to.be.true;
    });
  });

  describe('When getting a location', () => {
    it('should return the location', async () => {
      sandbox.stub(Location, 'findById').resolves(testLocation);

      await getLocation(req, res);

      expect(Location.findById.calledWith(locationId)).to.be.true;
      expect(res.json.calledWith(testLocation)).to.be.true;
    });

    it('should return 400 if the id is invalid', async () => {
      req.params.id = 'not-an-id';

      await getLocation(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Invalid location id' })).to.be.true;
    });

    it('should return 404 if the location is not found', async () => {
      sandbox.stub(Location, 'findById').resolves(null);

      await getLocation(req, res);

      expect(res.status.calledWith(404)).to.be.true;
      expect(res.json.calledWith({ message: 'Location not found' })).to.be.true;
    });
  });

  describe('When updating a location', () => {
    it('should update the location', async () => {
      const location = {
        id: locationId,
        ...testLocation,
      };
      location.save = sandbox.stub().resolves(location);
      sandbox.stub(Location, 'findById').resolves(location);
      sandbox.stub(Location, 'findOne').resolves(location);

      req.body = {
        name: '  Sydney Airport  ',
        code: ' syd ',
        address: '  2 Airport Drive  ',
      };

      await updateLocation(req, res);

      expect(location.name).to.equal('Sydney Airport');
      expect(location.code).to.equal('SYD');
      expect(location.address).to.equal('2 Airport Drive');
      expect(location.save.calledOnce).to.be.true;
      expect(res.json.calledOnce).to.be.true;
    });

    it('should return 400 if required fields are missing', async () => {
      req.body = { name: '' };

      await updateLocation(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'One or more required fields do not have a value' })).to
        .be.true;
    });

    it('should return 404 if the location is not found', async () => {
      sandbox.stub(Location, 'findById').resolves(null);

      await updateLocation(req, res);

      expect(res.status.calledWith(404)).to.be.true;
      expect(res.json.calledWith({ message: 'Location not found' })).to.be.true;
    });

    it('should return 409 if the location code already exists', async () => {
      const location = {
        id: locationId,
        ...testLocation,
        save: sandbox.stub(),
      };
      sandbox.stub(Location, 'findById').resolves(location);
      sandbox.stub(Location, 'findOne').resolves({ id: 'another-id', code: 'SYD' });

      req.body.code = 'SYD';

      await updateLocation(req, res);

      expect(res.status.calledWith(409)).to.be.true;
      expect(res.json.calledWith({ message: 'Location code already exists' })).to.be.true;
      expect(location.save.called).to.be.false;
    });
  });

  describe('When deleting a location', () => {
    it('should delete the location', async () => {
      sandbox.stub(Location, 'findByIdAndDelete').resolves(testLocation);

      await deleteLocation(req, res);

      expect(Location.findByIdAndDelete.calledWith(locationId)).to.be.true;
      expect(res.status.calledWith(200)).to.be.true;
      expect(res.json.calledWith({ message: 'Location deleted' })).to.be.true;
    });

    it('should return 400 if the id is invalid', async () => {
      req.params.id = 'not-an-id';

      await deleteLocation(req, res);

      expect(res.status.calledWith(400)).to.be.true;
      expect(res.json.calledWith({ message: 'Invalid location ID' })).to.be.true;
    });

    it('should return 404 if the location is not found', async () => {
      sandbox.stub(Location, 'findByIdAndDelete').resolves(null);

      await deleteLocation(req, res);

      expect(res.status.calledWith(404)).to.be.true;
      expect(res.json.calledWith({ message: 'Location not found' })).to.be.true;
    });
  });
});
