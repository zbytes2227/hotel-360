import { serialize } from 'cookie';

const handler = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, msg: 'Method not allowed.' });
  }

  // Invalidate the token cookie by setting empty value and maxAge 0
  res.setHeader('Set-Cookie', serialize('token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 0, // <-- This deletes the cookie
  }));

  return res.status(200).json({ success: true, msg: 'Logged out.' });
};

export default handler;
