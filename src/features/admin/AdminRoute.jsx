import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function AdminRoute() {
  const { user, token, adminComponentToken } = useAuth();

  const isAdmin = user && user.role === "admin";
  const hasToken = Boolean(token);
  const hasComponent = Boolean(adminComponentToken);

  if (!isAdmin || !hasToken || !hasComponent) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
