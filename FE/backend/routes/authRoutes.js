const express = require('express');
const router = express.Router();
const {
  login, register, logout, getMe,
  sendRegistrationOtp, verifyAndRegister,
  forgotPassword, verifyResetOtp, resetPassword
} = require('../controllers/authController');
const { googleSignIn, completeProfile } = require('../controllers/googleAuthController');
const { protect } = require('../middleware/authMiddleware');

router.post('/login', login);
router.post('/register', register);
router.post('/logout', protect, logout);
router.get('/me', protect, getMe);

// OTP-based student registration
router.post('/send-registration-otp', sendRegistrationOtp);
router.post('/verify-and-register', verifyAndRegister);

// Google OAuth student sign-in
router.post('/google', googleSignIn);
router.post('/google/complete-profile', completeProfile);

// Forgot Password Flow
router.post('/forgot-password', forgotPassword);
router.post('/verify-reset-otp', verifyResetOtp);
router.post('/reset-password', resetPassword);

module.exports = router;
