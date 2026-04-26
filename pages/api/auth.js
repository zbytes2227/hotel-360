import jwt from 'jsonwebtoken';
import connectDb from '@/middleware/mongoose';
import StaffUser from '@/model/StaffUser';

const handler = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ success: false, msg: 'Method not allowed' });
  }

  // Parse cookies
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) {
    return res.status(401).json({ success: false, msg: 'No cookies provided' });
  }

  const cookies = Object.fromEntries(
    cookieHeader.split(';').map(c => {
      const [key, ...v] = c.trim().split('=');
      return [key, decodeURIComponent(v.join('='))];
    })
  );

  const token = cookies.token;
  if (!token) {
    return res.status(401).json({ success: false, msg: 'No token cookie found' });
  }

  try {
    // Try verifying with both secret keys
    let decoded;

    try {
      decoded = jwt.verify(token, process.env.JWT_TOKEN_ADMIN);
    } catch (errAdmin) {
      decoded = jwt.verify(token, process.env.JWT_TOKEN_STAFF);
    }

    if (!decoded) {
      return res.status(401).json({ success: false, msg: 'Invalid token' });
    }

    // If admin
    if (decoded.role === 'admin') {
      return res.status(200).json({
        success: true,
        user: {
          id: 'admin',
          name: decoded.name,
          email: decoded.email,
          role: 'admin',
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
            "ManageSettings",
          ],
        },
        msg: 'Admin authenticated',
      });
    }

    // If staff
    const user = await StaffUser.findById(decoded.id).select('-password');
    if (!user || user.isBanned || !user.isActive) {
      return res.status(401).json({ success: false, msg: 'User inactive or not found' });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        designation: user.designation,
        features: user.features,
        profilePic: user.profilePic || '',
        isActive: user.isActive,
        isBanned: user.isBanned,
      },
      msg: 'User authenticated',
    });
  } catch (err) {
    console.error('Auth error:', err);
    return res.status(401).json({ success: false, msg: 'Invalid or expired token' });
  }
};

export default connectDb(handler);
