
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Checks auth and returns the user object if valid.
 * Returns null while loading or if not authenticated.
 */
export default function useAuthCheck(redirectTo = '/login') {
  const router = useRouter();
  const [user, setUser] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const checkAuth = async () => {
      try {
        const res = await fetch('/api/auth', {
          credentials: 'include',
        });

        if (!res.ok) throw new Error('Network response failed');
        
        const { success, user } = await res.json();

        if (!success || !user || user.isBanned) {
          if (isMounted) router.replace(redirectTo);
          setUser(null);
        } else {
          setUser(user);
        }
      } catch (error) {
        console.warn('Auth check failed:', error);
        if (isMounted) router.replace(redirectTo);
        setUser(null);
      }
    };

    checkAuth();

    return () => {
      isMounted = false;
    };
  }, [router, redirectTo]);

  return user; // Will be null (or the user) depending on fetch result
}
