import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import {
  fetchNotificationsForUser,
  getUnreadNotificationCount,
  markNotificationAsRead as markNotificationAsReadAPI,
  markAllNotificationsAsRead as markAllNotificationsAsReadAPI
} from "../features/notifications/api";
import "./NotificationBell.css"; // We will create this next

export function NotificationBell() {
    const { user, token } = useAuth();
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const [loading, setLoading] = useState(true);

    // Ref to detect clicks outside the dropdown
    const bellRef = useRef(null);

    const loadNotifications = useCallback(async () => {
        // Don't make API calls if user or token is not available
        if (!user?.user_id || !token) return;
        setLoading(true);
        try {
            const data = await fetchNotificationsForUser();
            setNotifications(data);
        } catch (error) {
            // Silently fail for background calls - don't show errors or redirect
            console.error("Error loading notifications:", error);
        } finally {
            setLoading(false);
        }
    }, [user?.user_id, token]);

    const loadUnreadCount = useCallback(async () => {
        // Don't make API calls if user or token is not available
        if (!user?.user_id || !token) return;
        try {
            const { count } = await getUnreadNotificationCount();
            setUnreadCount(count);
        } catch (error) {
            // Silently fail for background calls - don't show errors or redirect
            // This prevents redirect loops when token expires during polling
            console.error("Error loading unread count:", error);
            setUnreadCount(0);
        } 
    }, [user?.user_id, token]);

    // Click Outside Logic (Prevents overlap with UserMenu)
    useEffect(() => {
        function handleClickOutside(event) {
            if (bellRef.current && !bellRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        }
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [bellRef]);

    // Initial load and polling
    useEffect(() => {
        // Only start polling if both user and token are available
        if (!user?.user_id || !token) return;
        loadUnreadCount();
        
        const interval = setInterval(() => {
            loadUnreadCount();
            if (isOpen) loadNotifications();
        }, 30000);
        
        return () => clearInterval(interval);
    }, [user?.user_id, token, isOpen, loadNotifications, loadUnreadCount]);

    async function markNotificationAsRead(notificationId) {
        if (!user?.user_id) return;
        try {
            await markNotificationAsReadAPI(notificationId);
            setNotifications(prev => prev.map(n => n.notification_id === notificationId ? { ...n, is_read: 1 } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (error) {
            console.error("Error marking notification as read:", error);
        }
    }
    
    async function markAllNotificationsAsRead() {
        if (!user?.user_id) return;
        try {
            await markAllNotificationsAsReadAPI();
            setNotifications(prev => prev.map(n => ({ ...n, is_read: 1 })));
            setUnreadCount(0);
        } catch (error) {
            console.error("Error marking all as read:", error);
        }
    }

    if (!user) return null;

    return (
        <div className="notification-container" ref={bellRef}>
            <button
                className={`notification-trigger ${isOpen ? "active" : ""}`}
                onClick={() => {
                    setIsOpen(!isOpen);
                    if (!isOpen) loadNotifications();
                }}
            >
                <NotificationBellIcon />
                {unreadCount > 0 && (
                    <span className="notification-badge">
                        {unreadCount > 9 ? "9+" : unreadCount}
                    </span>
                )}
            </button>

            {isOpen && (
                <div className="notification-dropdown">
                    <div className="notification-header">
                        <h3>Notifications</h3>
                        {unreadCount > 0 && (
                            <button onClick={markAllNotificationsAsRead} className="mark-all-btn">
                                Mark all read
                            </button>
                        )}
                    </div>

                    <div className="notification-list">
                        {loading ? (
                            <div className="notification-status">Loading...</div>
                        ) : notifications.length === 0 ? (
                            <div className="notification-status">No notifications</div>
                        ) : (
                            notifications.map((notification) => {
                                const isRead = notification.is_read === 1 || notification.is_read === true;
                                return (
                                    <div
                                        key={notification.notification_id}
                                        className={`notification-item ${!isRead ? "unread" : ""}`}
                                        onClick={(e) => {
                                            e.preventDefault();
                                            if (!isRead) markNotificationAsRead(notification.notification_id);
                                        }}
                                    >
                                        <div className="notif-msg">{notification.message}</div>
                                        {notification.auction_title && (
                                            <div className="notif-context">
                                                Auction: {notification.auction_title}
                                            </div>
                                        )}
                                        <div className="notif-time">
                                            {new Date(notification.created_at).toLocaleString()}
                                        </div>
                                        {!isRead && <div className="unread-dot"></div>}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}

function NotificationBellIcon() {
    return (
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>
    );
}