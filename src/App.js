import React from 'react';
import {
  Routes,
  Route,
  Link,
  Navigate
} from 'react-router-dom';
import { useParams } from "react-router-dom"; // Moved this up with other router imports

import "./App.css";
import LoginPage from './features/users/loginPage';
import SignupPage from './features/users/signupPage';
import AuctionTable from "./features/auctions/auctionTable";
import CreateAuction from "./features/auctions/createAuction";
import AuctionDetail from "./features/auctions/auctionDetail";
import MyAuctions from "./features/auctions/myAuctions";
import TopUpPage from "./features/users/topUp";
import MyBalancePage from "./features/users/myBalance";
import WithdrawPage from "./features/users/withdraw";
import AboutPage from "./features/misc/about";
import { useAuth } from "./context/AuthContext";
import { NotificationBell } from "./components/NotificationBell";
import BidHistory from "./features/bids/BidHistory";
import MessagesPage from './features/messages/messagesPage';
import UserMenu from './components/UserMenu';
import ProfilePage from './features/users/profilePage';
import AdminRoute from "./features/admin/AdminRoute";
import AdminAuctionsPage from "./features/admin/AuctionsPage";
import AdminAuctionDetailPage from "./features/admin/AuctionDetailPage";
import AdminUsersPage from "./features/admin/UsersPage";
import AdminUserDetailPage from "./features/admin/UserDetailPage";

function App() {
  return <AppShell />;
}

function AppShell() {
  const { user, logout } = useAuth();
  const pathname = typeof window !== "undefined" ? window.location.pathname : "";
  const isAdminRoute = pathname.startsWith("/admin");
  return (
    <>
      {!isAdminRoute && (
      <nav className="nav-shell">
        <div className="nav-container">
          <Link to="/about" className="nav-brand">
            BruinBid <span>Marketplace</span>
          </Link>
          <div className="nav-group">
            <Link to="/" className="nav-pill">
              All Auctions
            </Link>
            <Link to="/auctions/new" className="nav-pill">
              Create Auction
            </Link>
          </div>
          <div className="nav-group nav-auth">
            {user ? (
              <>
                <UserMenu />
                <NotificationBell />
                <Link to="/messages" className="nav-pill">
                  Messages
                  {/* {unreadCount > 0 && (
                    <span style={{ marginLeft: "4px", fontSize: "10px" }}>
                      ({unreadCount})
                    </span>
                  )} */}
                </Link>
                <Link to="/profile" className="nav-pill">
                  Profile
                </Link>
                {user.role === "admin" && (
                  <Link to="/admin/auctions" className="nav-pill nav-pill--primary">
                    Admin
                  </Link>
                )}
                <button className="nav-pill" onClick={logout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="nav-pill">
                  Login
                </Link>
                <Link to="/signup" className="nav-pill nav-pill--primary">
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>
      )}

      <Routes>
        <Route path="/" element={<AuctionTable />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route
          path="/auctions/new"
          element={user ? <CreateAuction /> : <Navigate to="/login" replace />}
        />
        <Route path="/auctions/:auctionId" element={<AuctionDetail />} />

        <Route path="/about" element={<AboutPage />} />

        <Route path="/messages" element={user ? <MessagesPage /> : <Navigate to="/login" replace />} />
        <Route path="/topup" element={user ? <TopUpPage /> : <Navigate to="/login" replace />}/>

        {/* WRAPPER: ProfilePage renders for any path starting with /profile */}
        <Route path="/profile" element={<ProfilePage />}>

          <Route index element={<Navigate to="my-auctions" replace />} />

            <Route path="my-auctions" element={user ? <MyAuctions /> : <Navigate to="/login" />} />
            <Route path="my-bids" element={<BidHistory />} />
            <Route path="balance" element={user ? <MyBalancePage /> : <Navigate to="/login" />} />
            <Route path="topup" element={user ? <TopUpPage /> : <Navigate to="/login" replace />}/>
            <Route path="withdraw" element={user ? <WithdrawPage /> : <Navigate to="/login" replace />}/>

            <Route path=":userId" element={<UserIdRedirect />} /> 
            <Route path=":userId/auctions" element={<MyAuctions />} />

        </Route>

        <Route path="/admin" element={<AdminRoute />}>
          <Route index element={<Navigate to="auctions" replace />} />
          <Route path="auctions" element={<AdminAuctionsPage />} />
          <Route path="auctions/:auctionId" element={<AdminAuctionDetailPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="users/:userId" element={<AdminUserDetailPage />} />
        </Route>

        {/* TODO: You can also add a "404 Not Found" page
          <Route path="*" element={<NotFoundPage />} />
        */}
      </Routes>
      {!isAdminRoute && (
        <footer style={{ textAlign: "center", padding: "16px 0", color: "#666" }}>
          <Link to="/about" style={{ textDecoration: "none", color: "#445" }}>
            About BruinBid
          </Link>{" "}
          · A bid website exclusively for Bruins!
        </footer>
      )}
    </>
  )
}

// Helper to handle /profile/:userId redirection
function UserIdRedirect() {
  const { userId } = useParams();
  return <Navigate to={`/profile/${userId}/auctions`} replace />;
}

export default App;
