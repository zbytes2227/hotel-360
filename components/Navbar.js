'use client';
import React, { useEffect, useState } from 'react'; 
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import '../app/globals.css';
import Link from 'next/link';

const Navbar = () => {
  const [user, setUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth');
        const data = await res.json();

        if (data.success && data.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      } catch (err) {
        console.error('Auth check failed:', err);
        setUser(null);
      }
    };

    // checkAuth();
  }, []);

  return (
    <nav className="fixed top-0 left-0 w-full bg-white bg-opacity-30 backdrop-blur-md polymorph-shadow px-6 py-3 flex items-center">
    <Link href={"/"} className="flex items-center gap-2.5 hover:cursor-pointer">
      <Image
        src="/images/icon0.svg" 
        alt="Hotel360 Logo"
        width={30}
        height={30}
        priority
      />
      <span className="text-2xl font-bold text-indigo-600 select-none">
        {process.env.NEXT_PUBLIC_BRAND_NAME}
      </span>
    </Link>
  </nav>

  );
};

export default Navbar;
