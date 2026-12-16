const { expect } = require('chai');
const sinon = require('sinon');

const { authorize } = require('./authMiddleware');

const run = (roles, role) => {
  const req = { user: { role } };
  const res = {
    status: sinon.stub().returnsThis(),
    json: sinon.stub(),
  };
  const next = sinon.stub();
  authorize(roles)(req, res, next);
  return { res, next };
};

describe('Role checks', () => {
  it('allows staff through a staff or admin action', () => {
    const { res, next } = run(['staff', 'admin'], 'staff');

    expect(next.calledOnce).to.be.true;
    expect(res.status.called).to.be.false;
  });

  it('allows admin through an admin-only action', () => {
    const { res, next } = run(['admin'], 'admin');

    expect(next.calledOnce).to.be.true;
    expect(res.status.called).to.be.false;
  });

  it('rejects a customer on a staff or admin action', () => {
    const { res, next } = run(['staff', 'admin'], 'customer');

    expect(next.called).to.be.false;
    expect(res.status.calledOnceWith(403)).to.be.true;
    expect(res.json.calledOnceWith({ message: 'Not authorized, insufficient permissions' })).to.be
      .true;
  });

  it('rejects staff on an admin-only action', () => {
    const { res, next } = run(['admin'], 'staff');

    expect(next.called).to.be.false;
    expect(res.status.calledOnceWith(403)).to.be.true;
    expect(res.json.calledOnceWith({ message: 'Not authorized, insufficient permissions' })).to.be
      .true;
  });
});
