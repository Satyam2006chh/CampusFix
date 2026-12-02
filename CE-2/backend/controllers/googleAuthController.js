const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CHITKARA_DOMAIN = 'chitkara.edu.in';

const client = new OAuth2Client(CLIENT_ID);

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });

// Temp tokens store for profile completion { email → { name, email, googleId } }
const pendingProfiles = new Map();

// @desc    Verify Google ID token, login or create account directly
// @route   POST /api/auth/google
const googleSignIn = async (req, res) => {
  const { credential } = req.body;
  if (!credential) return res.status(400).json({ message: 'Google credential is required.' });

  try {
    const ticket = await client.verifyIdToken({
      idToken: credential,
      audience: CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { email, sub: googleId } = payload;

    // Block non-chitkara emails
    if (!email || !email.toLowerCase().endsWith(`@${CHITKARA_DOMAIN}`)) {
      return res.status(403).json({
        message: `Only @${CHITKARA_DOMAIN} email addresses are permitted. Please use your official Chitkara University email.`,
      });
    }

    const emailLower = email.toLowerCase();

    // Extract name from email: satyam3396.beai24 → satyam → Satyam
    const localPart = emailLower.split('@')[0]; // satyam3396.beai24
    const rawName = localPart.split(/[.\d]/)[0];  // satyam
    const extractedName = rawName.charAt(0).toUpperCase() + rawName.slice(1); // Satyam

    // Check if user already exists
    const existing = await User.findOne({ email: emailLower, role: 'student' });

    if (existing) {
      if (existing.is_active === 0) {
        return res.status(401).json({ message: 'Your account has been disabled. Contact Admin.' });
      }
      const token = generateToken(existing._id || existing.id);
      return res.json({
        token,
        user: {
          id: existing._id || existing.id,
          name: existing.name,
          email: existing.email,
          role: existing.role,
          is_active: existing.is_active,
        },
      });
    }

    // New user — create account directly, no profile step needed
    const user = await User.create({
      name: extractedName,
      email: emailLower,
      password: `google_oauth_${googleId}_${Date.now()}`,
      roll_no: '',
      phone: '',
      role: 'student',
      is_active: 1,
    });

    const token = generateToken(user._id || user.id);
    return res.status(201).json({
      token,
      user: {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        is_active: user.is_active,
      },
    });

  } catch (err) {
    console.error('Google auth error:', err.message);
    return res.status(401).json({ message: 'Google verification failed. Please try again.' });
  }
};

// @desc    Complete profile after Google sign-in (first time only)
// @route   POST /api/auth/google/complete-profile
const completeProfile = async (req, res) => {
  const { tempToken, roll_no, department, phone } = req.body;

  if (!tempToken || !roll_no || !department || !phone) {
    return res.status(400).json({ message: 'All fields are required.' });
  }

  try {
    // Verify temp token
    const decoded = jwt.verify(tempToken, process.env.JWT_SECRET);
    const { email, name, picture } = decoded;

    // Check not already registered
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: 'Account already exists. Please sign in.' });
    }

    // Create student account (no password — Google auth)
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: `google_${Date.now()}_${Math.random()}`, // placeholder, never used
      roll_no,
      phone: phone.replace(/\D/g, ''),
      designation: department,
      role: 'student',
      is_active: 1,
    });

    pendingProfiles.delete(email.toLowerCase());

    const token = generateToken(user._id || user.id);
    return res.status(201).json({
      token,
      user: {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        is_active: user.is_active,
      },
    });

  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ message: 'Session expired. Please sign in with Google again.' });
    }
    console.error('completeProfile error:', err.message);
    return res.status(500).json({ message: err.message });
  }
};

module.exports = { googleSignIn, completeProfile };
