"use client"
import '../globals.css';
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from 'next/image';
import Navbar from '@/components/Navbar';

const Login = () => {
  const router = useRouter();

  const [id, setId] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Simple email-like validation for id (you can adjust this)
  const isIdValid = id.trim().length > 3; // simple validation
  const isPasswordValid = password.length >= 6;

  // Submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isIdValid || !isPasswordValid) {
      setMessage("Please enter valid ID and password (min 6 chars).");
      return;
    }
    setLoading(true);
    setMessage("");

    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId: id, password, mode: "login" }),
      });
      const data = await res.json();
      if (data.success) {
        router.push("/admin/dashboard");
      } else {
        setMessage(data.msg || "Login failed");
      }
    } catch (e) {
      setMessage("Network error" + e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-gradient-to-tr from-indigo-50 via-white to-indigo-50 flex flex-col justify-center items-center pt-20 px-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white bg-opacity-70 polymorph-shadow rounded-2xl p-8 max-w-sm w-full backdrop-blur-md"
        >
          {/* Small logo and title */}
          <div className="flex flex-col items-center mb-6">
            <div className="w-16 h-16 bg-indigo-600 rounded-full flex justify-center items-center text-white font-bold text-xl select-none shadow-lg relative overflow-hidden">
              <Image
                src="/images/icon0.svg"
                alt="Icon"
                fill
                style={{ objectFit: 'cover' }}
                priority={true}
              />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-indigo-700 select-none">
              Login
            </h2>
          </div>

          {/* ID Input */}
          <label className="block text-sm font-semibold mb-1 text-indigo-800 select-none">
            User ID
          </label>
          <input
            type="text"
            value={id}
            onChange={(e) => setId(e.target.value)}
            disabled={loading}
            placeholder="Enter your user ID"
            className={`w-full mb-5 p-3 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition ${!isIdValid && id.length > 0 ? "border-red-500" : "border-gray-300"
              }`}
            required
          />

          {/* Password Input with toggle */}
          <label className="block text-sm font-semibold mb-1 text-indigo-800 select-none">
            Password
          </label>
          <div className="relative mb-6">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              placeholder="Enter your password"
              className={`w-full p-3 rounded-lg border focus:outline-none focus:ring-2 focus:ring-indigo-500 transition ${!isPasswordValid && password.length > 0
                ? "border-red-500"
                : "border-gray-300"
                }`}
              required
              minLength={6}
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-3 text-indigo-600 hover:text-indigo-800 focus:outline-none hover:cursor-pointer"
              aria-label={showPassword ? "Hide password" : "Show password"}
              tabIndex={-1}
            >
              {!showPassword ? (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width={24}
                  height={24}
                  fill="currentColor"
                  className="bi bi-eye-slash-fill"
                  viewBox="0 0 16 16"
                >
                  <path d="m10.79 12.912-1.614-1.615a3.5 3.5 0 0 1-4.474-4.474l-2.06-2.06C.938 6.278 0 8 0 8s3 5.5 8 5.5a7 7 0 0 0 2.79-.588M5.21 3.088A7 7 0 0 1 8 2.5c5 0 8 5.5 8 5.5s-.939 1.721-2.641 3.238l-2.062-2.062a3.5 3.5 0 0 0-4.474-4.474z" />
                  <path d="M5.525 7.646a2.5 2.5 0 0 0 2.829 2.829zm4.95.708-2.829-2.83a2.5 2.5 0 0 1 2.829 2.829zm3.171 6-12-12 .708-.708 12 12z" />
                </svg>

              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width={24}
                  height={24}
                  fill="currentColor"
                  className="bi bi-eye-fill"
                  viewBox="0 0 16 16"
                >
                  <path d="M10.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0" />
                  <path d="M0 8s3-5.5 8-5.5S16 8 16 8s-3 5.5-8 5.5S0 8 0 8m8 3.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7" />
                </svg>

              )}
            </button>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading || !isIdValid || !isPasswordValid}
            className={`w-full rounded-lg py-3 text-white font-semibold
              bg-gradient-to-r from-indigo-500 via-purple-600 to-pink-500
              shadow-lg hover:cursor-pointer
              relative
              overflow-hidden
              disabled:opacity-60 disabled:cursor-not-allowed
              hover:brightness-110
              transition
            `}
          >
            {/* Polished shine effect */}
            <span
              aria-hidden="true"
              className="absolute left-0 top-0 w-1/3 h-full bg-white opacity-20
                transform -skew-x-12
                animate-shine
              "
            />
            {loading ? "Signing in..." : "Login"}
          </button>

          {/* Message */}
          {message && (
            <p className="mt-4 text-center text-sm text-red-600 select-none">
              {message}
            </p>
          )}
        </form>
      </main>

    </>
  );
};

export default Login;
