const bcrypt = require('bcrypt');
const { expect } = require('chai');
const sinon = require('sinon');

const User = require('./User');

describe('User password storage', () => {
  let sandbox;

  beforeEach(() => {
    sandbox = sinon.createSandbox();
  });

  afterEach(() => {
    sandbox.restore();
  });

  it('hashes the password with a bcrypt salt before saving', async () => {
    const user = new User({
      name: 'Tommy Test',
      email: 'tommy@mailinator.com',
      password: 'password1',
    });
    const genSalt = sandbox.stub(bcrypt, 'genSalt').resolves('salt-value');
    const hash = sandbox.stub(bcrypt, 'hash').resolves('hashed-value');

    await new Promise((resolve, reject) => {
      user.schema.s.hooks.execPre('save', user, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });

    expect(genSalt.calledOnceWith(10)).to.be.true;
    expect(hash.calledOnceWith('password1', 'salt-value')).to.be.true;
    expect(user.password).to.equal('hashed-value');
  });
});
