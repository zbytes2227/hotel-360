"use client";

import React, { useEffect, useState, useRef } from "react";
import Image from "next/image";
import Navbar from "./Navbar";
import { useRouter, usePathname } from "next/navigation";

const tabs = [
    { id: "admin/dashboard", label: "Dashboard", feature: "ViewDashboard" },
    { id: "admin/rooms", label: "Rooms", feature: "ViewRooms" },
    { id: "admin/customers", label: "Customers", feature: "ViewCustomers" },
    { id: "admin/bookings", label: "Bookings", feature: "ViewBookings" },
    { id: "admin/billing", label: "Billing", feature: "ViewBilling" },
    { id: "admin/availability", label: "Availability", feature: "ViewAvailability" },
    { id: "admin/users", label: "Users", feature: "ManageUsers" },
    { id: "admin/settings", label: "Settings", feature: "ManageSettings" },
];

// Utility function: Matches most-specific tab to pathname
function getActiveTab(pathname, tabs) {
    const p = pathname.startsWith("/") ? pathname.slice(1) : pathname;
    return (
        tabs
            .filter(tab => p === tab.id || p.startsWith(tab.id + "/"))
            .sort((a, b) => b.id.length - a.id.length)[0]?.id || ""
    );
}

const Sidebar = ({ user }) => {
    const router = useRouter();
    const pathname = usePathname();
    const [activeTab, setActiveTab] = useState(() => getActiveTab(pathname, tabs));
    const ignoreNextPathnameChange = useRef(false);
    const [isOpen, setIsOpen] = useState(false);

    // Enhanced user state management
    const [userState, setUserState] = useState({
        current: user,
        cached: user || null,
        isLoading: !user,
        hasInitialized: !!user
    });

    // Update user state when user prop changes
    useEffect(() => {
        setUserState(prev => {
            if (user) {
                return {
                    current: user,
                    cached: user,
                    isLoading: false,
                    hasInitialized: true
                };
            } else if (prev.hasInitialized && !user) {
                // User was available but now isn't - keep cached data, show subtle loading
                return {
                    current: null,
                    cached: prev.cached,
                    isLoading: true,
                    hasInitialized: true
                };
            }
            return prev;
        });
    }, [user]);

    // Enhanced tab access checking with persistent state
    const getTabAccess = (feature) => {
        const userToCheck = userState.current || userState.cached;
        
        if (!feature) return 'accessible'; // No feature required
        if (!userToCheck) return userState.hasInitialized ? 'denied' : 'loading';
        
        const hasFeature = userToCheck.features?.includes(feature) || userToCheck.features?.includes("all");
        return hasFeature ? 'accessible' : 'denied';
    };

    // Memoize tab access states to prevent recalculation on every render
    const tabAccessStates = React.useMemo(() => {
        return tabs.reduce((acc, tab) => {
            acc[tab.id] = getTabAccess(tab.feature);
            return acc;
        }, {});
    }, [userState]);

    const handleTabClick = (id, accessState) => {
        if (accessState !== 'accessible') return;
        
        setActiveTab(id);
        ignoreNextPathnameChange.current = true;
        router.push("/" + id);
        setIsOpen(false);
    };

    // Sync with URL unless just set via click
    useEffect(() => {
        if (ignoreNextPathnameChange.current) {
            ignoreNextPathnameChange.current = false;
            return;
        }
        setActiveTab(getActiveTab(pathname, tabs));
    }, [pathname]);

    const onLogout = async () => {
        try {
            await fetch("/api/logout", { method: "POST", credentials: "include" });
        } catch (e) {
            console.error("Logout failed", e);
        } finally {
            setUserState({
                current: null,
                cached: null,
                isLoading: false,
                hasInitialized: false
            });
            window.location.reload();
        }
    };

    // Get button styles based on access state
    const getButtonStyles = (id, accessState, isActive) => {
        const baseClasses = "flex items-center gap-3 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200";
        
        if (accessState === 'loading') {
            return `${baseClasses} bg-gray-50 text-gray-500 animate-pulse cursor-wait`;
        }
        
        if (accessState === 'denied') {
            return `${baseClasses} bg-gray-100 text-gray-400 cursor-not-allowed opacity-60`;
        }
        
        if (isActive) {
            return `${baseClasses} bg-indigo-500 text-white shadow-lg transform scale-[1.02]`;
        }
        
        return `${baseClasses} hover:bg-indigo-50 text-gray-700 hover:text-indigo-700 hover:scale-[1.01]`;
    };

    // Get icon styles based on access state
    const getIconStyles = (accessState, isActive) => {
        if (accessState === 'loading') return "text-gray-400";
        if (accessState === 'denied') return "text-gray-400";
        if (isActive) return "text-white";
        return "text-indigo-600";
    };

    const displayUser = userState.current || userState.cached;

    return (
        <>
            {/* Hamburger toggle for mobile */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="fixed top-3 left-4 z-50 p-1.5 bg-white/30 backdrop-blur-md rounded-md shadow-md md:hidden"
                aria-label="Toggle Sidebar"
            >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
                    strokeWidth={2} stroke="currentColor" className="w-6 h-6 text-indigo-600">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
            </button>

            <div className="md:hidden">
                <Navbar className="" />
            </div>

            <aside className={`fixed top-0 left-0 z-40 h-screen min-w-64 max-w-64 w-64 bg-white/20 backdrop-blur-lg border-r border-white/20 shadow-xl polymorph-shadow flex flex-col justify-between p-4 transition-transform duration-300 md:translate-x-0 ${isOpen ? "translate-x-0" : "-translate-x-full"
                } md:static md:flex`}
            >
                {/* Logo */}
                <div className="flex items-center gap-2 mb-6">
                    <Image src="/images/icon0.svg" alt="Prime360 Logo" width={32} height={32} priority />
                    <span className="text-2xl font-bold text-indigo-600 select-none cursor-default">
                         {process.env.NEXT_PUBLIC_BRAND_NAME}
                    </span>
                </div>

                {/* Navigation Tabs */}
                <nav className="flex flex-col gap-2 flex-grow">
                    {tabs.map(({ id, label, feature }) => {
                        const accessState = tabAccessStates[id];
                        const isActive = activeTab === id;
                        const isClickable = accessState === 'accessible';

                        return (
                            <button
                                key={id}
                                onClick={() => handleTabClick(id, accessState)}
                                disabled={!isClickable}
                                className={getButtonStyles(id, accessState, isActive)}
                                tabIndex={isClickable ? 0 : -1}
                                aria-disabled={!isClickable}
                                title={accessState === 'denied' ? 'Access denied' : 
                                       accessState === 'loading' ? 'Loading permissions...' : label}
                            >
                                <span className={getIconStyles(accessState, isActive)}>
                                    {accessState === 'loading' ? (
                                        // Loading spinner
                                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="m4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                    ) : (
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width={16}
                                            height={16}
                                            fill="currentColor"
                                            viewBox="0 0 16 16"
                                        >
                                            <path
                                                fillRule="evenodd"
                                                d="M10 12.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 .5.5v2a.5.5 0 0 0 1 0v-2A1.5 1.5 0 0 0 9.5 2h-8A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-2a.5.5 0 0 0-1 0z"
                                            />
                                            <path
                                                fillRule="evenodd"
                                                d="M15.854 8.354a.5.5 0 0 0 0-.708l-3-3a.5.5 0 0 0-.708.708L14.293 7.5H5.5a.5.5 0 0 0 0 1h8.793l-2.147 2.146a.5.5 0 0 0 .708.708z"
                                            />
                                        </svg>
                                    )}
                                </span>
                                <span className={accessState === 'loading' ? 'animate-pulse' : ''}>
                                    {label}
                                </span>
                                {accessState === 'loading' && (
                                    <span className="ml-auto text-xs opacity-60">...</span>
                                )}
                            </button>
                        );
                    })}
                </nav>

                {/* User Card with Logout */}
                {displayUser && (
                    <div className={`mt-auto p-3 rounded-xl bg-white/40 backdrop-blur-md shadow-lg flex items-center justify-between gap-3 transition-opacity duration-200 ${
                        userState.isLoading ? 'opacity-75' : ''
                    }`}>
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <Image
                                    src={displayUser.profilePic || "/images/default-user.svg"}
                                    alt="User"
                                    width={40}
                                    height={40}
                                    className="rounded-full object-cover shadow"
                                />
                                {userState.isLoading && (
                                    <div className="absolute inset-0 rounded-full bg-white/20 animate-pulse"></div>
                                )}
                            </div>
                            <div className="text-sm">
                                <p className="font-semibold text-indigo-700 leading-tight">{displayUser.name}</p>
                                <p className="text-gray-600 text-xs">{displayUser.designation}</p>
                            </div>
                        </div>
                        {/* Logout */}
                        <button
                            onClick={onLogout}
                            title="Logout"
                            className="p-2 rounded-full text-red-600 hover:bg-red-100 transition hover:cursor-pointer"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width={16}
                                height={16}
                                fill="currentColor"
                                viewBox="0 0 16 16"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M10 12.5a.5.5 0 0 1-.5.5h-8a.5.5 0 0 1-.5-.5v-9a.5.5 0 0 1 .5-.5h8a.5.5 0 0 1 .5.5v2a.5.5 0 0 0 1 0v-2A1.5 1.5 0 0 0 9.5 2h-8A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h8a1.5 1.5 0 0 0 1.5-1.5v-2a.5.5 0 0 0-1 0z"
                                />
                                <path
                                    fillRule="evenodd"
                                    d="M15.854 8.354a.5.5 0 0 0 0-.708l-3-3a.5.5 0 0 0-.708.708L14.293 7.5H5.5a.5.5 0 0 0 0 1h8.793l-2.147 2.146a.5.5 0 0 0 .708.708z"
                                />
                            </svg>
                        </button>
                    </div>
                )}
            </aside>
        </>
    );
};

export default Sidebar;
