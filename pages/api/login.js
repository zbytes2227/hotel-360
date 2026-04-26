import connectDb from '@/middleware/mongoose';
import jwt from 'jsonwebtoken';
import bcrypt from "bcrypt";
import { serialize } from 'cookie';
import StaffUser from '@/model/StaffUser';
import rateLimit from '@/utils/rateLimiter';

const handler = async (req, res) => {
  await rateLimit(req, res); // Brute force protection

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, msg: 'Method not allowed.' });
  }

  try {
    const { loginId, password } = req.body;

    // Input Validation (basic sanitization)
    if (!loginId || !password || typeof loginId !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ success: false, msg: 'Invalid credentials.' });
    }

    // === ✅ Admin Login (from .env) ===
    if (
      loginId === process.env.ADMIN_USERNAME &&
      password === process.env.ADMIN_PASSWORD
    ) {
      const adminPayload = {
        id: 'admin',
        role: 'admin',
        name: 'Hotel Administrator',
        email: process.env.ADMIN_EMAIL || 'admin@hotel360.com',
        features: [
          "ViewDashboard",
          "ViewRooms",
          "ManageRooms",
          "ViewCustomers",
          "ManageCustomers",
          "ViewBookings",
          "ManageBookings",
          "ViewBilling",
          "ManageBilling",
          "ViewAvailability",
          "ManageUsers",
          "ManageSettings"
        ],
        msg: "Admin Login Successful"
      };

      const token = jwt.sign(adminPayload, process.env.JWT_TOKEN_ADMIN, {
        expiresIn: '30d',
      });

      res.setHeader(
        'Set-Cookie',
        serialize('token', token, {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'strict',
          path: '/',
          maxAge: 60 * 60 * 24 * 30, // 30 days
        })
      );

      return res.status(200).json({
        success: true,
        msg: 'Admin login successful.',
        user: adminPayload,
        token,
      });
    }

    // === ✅ Staff User Login (from DB) ===
    const staff = await StaffUser.findOne({ phone: loginId }).select('+password');
    console.log(staff);

    if (!staff || !staff.isActive || staff.isBanned) {
      return res.status(401).json({ success: false, msg: 'Invalid credentials or account disabled.' });
    }

    const passwordMatch = await bcrypt.compare(password, staff.password);

    if (!passwordMatch) {
      return res.status(401).json({ success: false, msg: 'Invalid credentials.' });
    }

    // --- ADD THIS: Save the latest login time to database ---
    await StaffUser.findByIdAndUpdate(staff._id, { $set: { lastLogin: new Date() } });
    // ---

    const staffPayload = {
      id: staff._id,
      name: staff.name,
      email: staff.email,
      role: staff.role,
      designation: staff.designation,
      features: staff.features,
      profilePic: staff.profilePic || '',
    };

    const token = jwt.sign(staffPayload, process.env.JWT_TOKEN_STAFF, {
      expiresIn: '30d',
    });

    res.setHeader(
      'Set-Cookie',
      serialize('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      })
    );

    return res.status(200).json({
      success: true,
      msg: 'Login successful.',
      user: staffPayload,
      token,
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, msg: 'Server error.' });
  }
};

export default connectDb(handler);
