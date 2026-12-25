import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { activePlanTrial } from '../domain/planTrial';
import type { User, UserRole } from '../domain/types';
import { clearBrowserSession } from './sessionUser';

interface ProtectedRouteProps {
  element: React.ReactElement;
  allowedType: UserRole | "ALL";
  allowPendingPayment?: boolean;
  allowPendingPassword?: boolean;
}

export const homeByRole: Record<UserRole, string> = {
  ADMIN: '/admin/personals',
  PERSONAL: '/',
  STUDENT: '/my-workouts',
};

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ element, allowedType, allowPendingPayment, allowPendingPassword }) => {
  const location = useLocation();
  const userRaw = localStorage.getItem('user');

  if (!userRaw) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  try {
    const user = JSON.parse(userRaw) as Partial<User>;
    if (!user.type || !homeByRole[user.type]) throw new Error('Invalid cached profile');
    if (user.password_change_pending && !allowPendingPassword) {
      return <Navigate to="/trocar-senha" replace />;
    }
    if (!allowPendingPayment && user.type === 'PERSONAL' &&
      (user.pending_subscription_id || user.subscription_trial) && !user.subscription_id && !activePlanTrial(user.subscription_trial)) {
      return <Navigate to="/assinatura" replace />;
    }
    if (allowedType === 'ALL' || user.type === allowedType) return element;
    return <Navigate to={user.type && homeByRole[user.type] ? homeByRole[user.type] : '/login'} replace />;
  } catch {
    clearBrowserSession();
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
};

export default ProtectedRoute;
