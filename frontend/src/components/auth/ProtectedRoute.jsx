import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

const ProtectedRoute = ({ children, allowedRoles = [] }) => {
    const { isAuthenticated, userType, loading } = useAuth();
    console.log('ProtectedRoute Debug:', { isAuthenticated, userType, allowedRoles, loading, path: window.location.pathname });

    if (loading) {
        return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
    }

    if (!isAuthenticated) {
        // Redirect to login page if not authenticated
        return <Navigate to="/login" replace />;
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(userType)) {
        // Redirect to their own dashboard if they don't have access to this role
        return <Navigate to={`/${userType}`} replace />;
    }

    return children;
};

export default ProtectedRoute;
