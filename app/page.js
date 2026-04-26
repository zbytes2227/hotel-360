"use client";

import Boot from "@/components/Boot";
import Sidebar from "@/components/Sidebar";
import useAuthCheck from "@/components/useAuthCheck";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function Home() {
  const user = useAuthCheck();
  const router = useRouter();

  useEffect(() => {
    // Only decide after user is loaded (auth check completed: user is either object or null)
    if (user === undefined) return; // assuming your hook returns undefined while loading
    const timer = setTimeout(() => {
      if (user) {
        router.push("/admin/dashboard");
      } else {
        router.push("/login");
      }
    }, 1500); // shorter 1.2s, feels snappier and modern

    return () => clearTimeout(timer); // Cleanup on unmount or on re-run
  }, [user, router]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">
      <img src="/videos/boot.gif" alt="Loading..." className="w-48 h-48" />
    </div>
  );
}
