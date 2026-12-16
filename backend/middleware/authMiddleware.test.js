const { expect } = require('chai');
const jwt = require('jsonwebtoken');
const sinon = require('sinon');

const { protect } = require('./authMiddleware');
const User = require('../models/User');

const secret = 'jwt-secret';

const mockRes = () => ({
  status: sinon.stub().returnsThis(),
  json: sinon.stub(),
});

describe('Auth middleware', () => {
  let sandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
    process.env.JWT_SECRET = secret;
  });

  afterEach(() => {
    sandbox.restore();
  });

  it('rejects a request with no token', async () => {
    const req = { headers: {} };
    const res = mockRes();
    const next = sinon.stub();

    await protect(req, res, next);

    expect(res.status.calledOnceWith(401)).to.be.true;
    expect(res.json.calledOnceWith({ message: 'Not authorized, no token' })).to.be.true;
    expect(next.called).to.be.false;
  });

  it('rejects an invalid token', async () => {
    const req = { headers: { authorization: 'Bearer not-a-token' } };
    const res = mockRes();
    const next = sinon.stub();

    await protect(req, res, next);

    expect(res.status.calledOnceWith(401)).to.be.true;
    expect(res.json.calledOnceWith({ message: 'Not authorized, token failed' })).to.be.true;
    expect(next.called).to.be.false;
  });

  it('rejects an expired token', async () => {
    const token = jwt.sign({ id: 'user-1', exp: Math.floor(Date.now() / 1000) - 10 }, secret);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = sinon.stub();

    await protect(req, res, next);

    expect(res.status.calledOnceWith(401)).to.be.true;
    expect(res.json.calledOnceWith({ message: 'Not authorized, token failed' })).to.be.true;
    expect(next.called).to.be.false;
  });

  it('rejects a valid token when the user no longer exists', async () => {
    const token = jwt.sign({ id: 'user-1' }, secret);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const res = mockRes();
    const next = sinon.stub();
    sandbox.stub(User, 'findById').returns({ select: sinon.stub().resolves(null) });

    await protect(req, res, next);

    expect(res.status.calledOnceWith(401)).to.be.true;
    expect(res.json.calledOnceWith({ message: 'Not authorized, token failed' })).to.be.true;
    expect(next.called).to.be.false;
  });
});
