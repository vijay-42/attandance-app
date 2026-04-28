const User = require('../models/User');

const challengeStore = new Map();
const rpName = 'FaceAttend';
const rpID = process.env.RP_ID || 'localhost';
const origin = process.env.ORIGIN || 'http://localhost:3000';

let simplewebauthn;
try {
  simplewebauthn = require('@simplewebauthn/server');
} catch (e) {
  simplewebauthn = null;
}

const registerOptions = async (req, res) => {
  try {
    if (!simplewebauthn) {
      return res.status(501).json({ error: 'WebAuthn not configured' });
    }
    const { userId } = req.body;
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const options = await simplewebauthn.generateRegistrationOptions({
      rpName,
      rpID,
      userID: user.id,
      userName: user.name,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'discouraged',
        userVerification: 'preferred',
      },
    });

    challengeStore.set(user.id, options.challenge);
    res.json(options);
  } catch (error) {
    console.error('Error generating registration options:', error);
    res.status(500).json({ error: error.message });
  }
};

const registerVerify = async (req, res) => {
  try {
    if (!simplewebauthn) {
      return res.status(501).json({ error: 'WebAuthn not configured' });
    }
    const { userId, credential } = req.body;
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const expectedChallenge = challengeStore.get(user.id);
    if (!expectedChallenge) {
      return res.status(400).json({ error: 'No challenge found' });
    }

    const verification = await simplewebauthn.verifyRegistrationResponse({
      response: credential,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
    });

    if (verification.verified && verification.registrationInfo) {
      const { credentialID, credentialPublicKey, counter } = verification.registrationInfo;
      await user.update({
        credentialId: Buffer.from(credentialID).toString('base64url'),
        publicKey: Buffer.from(credentialPublicKey).toString('base64url'),
        counter,
      });
      challengeStore.delete(user.id);
      res.json({ verified: true });
    } else {
      res.status(400).json({ verified: false, error: 'Verification failed' });
    }
  } catch (error) {
    console.error('Error verifying registration:', error);
    res.status(500).json({ error: error.message });
  }
};

const authOptions = async (req, res) => {
  try {
    if (!simplewebauthn) {
      return res.status(501).json({ error: 'WebAuthn not configured' });
    }
    const { userId } = req.body;
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (!user.credentialId) {
      return res.status(400).json({ error: 'No fingerprint registered for this user' });
    }

    const options = await simplewebauthn.generateAuthenticationOptions({
      rpID,
      allowCredentials: [
        {
          id: Buffer.from(user.credentialId, 'base64url'),
          type: 'public-key',
        },
      ],
      userVerification: 'preferred',
    });

    challengeStore.set(user.id, options.challenge);
    res.json(options);
  } catch (error) {
    console.error('Error generating auth options:', error);
    res.status(500).json({ error: error.message });
  }
};

const authVerify = async (req, res) => {
  try {
    if (!simplewebauthn) {
      return res.status(501).json({ error: 'WebAuthn not configured' });
    }
    const { userId, credential } = req.body;
    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const expectedChallenge = challengeStore.get(user.id);
    if (!expectedChallenge) {
      return res.status(400).json({ error: 'No challenge found' });
    }

    const verification = await simplewebauthn.verifyAuthenticationResponse({
      response: credential,
      expectedChallenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      authenticator: {
        credentialID: Buffer.from(user.credentialId, 'base64url'),
        credentialPublicKey: Buffer.from(user.publicKey, 'base64url'),
        counter: user.counter,
      },
    });

    if (verification.verified) {
      await user.update({ counter: verification.authenticationInfo.newCounter });
      challengeStore.delete(user.id);
      res.json({ verified: true, userId: user.id, userName: user.name });
    } else {
      res.status(400).json({ verified: false, error: 'Authentication failed' });
    }
  } catch (error) {
    console.error('Error verifying auth:', error);
    res.status(500).json({ error: error.message });
  }
};

module.exports = { registerOptions, registerVerify, authOptions, authVerify };
