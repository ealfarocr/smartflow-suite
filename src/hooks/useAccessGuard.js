import { useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useFirebase } from '../context/FirebaseContext';
import { isMasterAdmin } from '../config/masterAdminConfig';

/**
 * useAccessGuard - Hook for Option A: Verify access on every navigation
 * 
 * This hook checks if the current user still has valid access to the current company
 * on every route change. If access is revoked (user deleted from business), 
 * the user is forced to logout.
 */
export const useAccessGuard = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { user, checkUserAccess, logout } = useFirebase();
    const lastCheck = useRef(Date.now());
    const isChecking = useRef(false);

    // Minimum time between checks (500ms to avoid rapid repeated checks)
    const MIN_CHECK_INTERVAL = 500;

    const verifyAccess = useCallback(async () => {
        // Skip if already checking or no user
        if (isChecking.current || !user) return;

        // Skip if too soon since last check
        const now = Date.now();
        if (now - lastCheck.current < MIN_CHECK_INTERVAL) return;

        // Skip for login page
        if (location.pathname === '/login') return;

        // Get current context
        const email = user.email;
        const companyId = localStorage.getItem('crm_spreadsheet_id');

        // Skip for Master Admin
        if (isMasterAdmin(email)) return;

        // Skip if no company context (new user or global mode)
        if (!companyId || companyId === 'global') return;

        isChecking.current = true;
        lastCheck.current = now;

        try {
            const result = await checkUserAccess(email, companyId);

            if (!result.valid) {
                console.log('🚨 ACCESS REVOKED - Forcing logout');

                // Clear session data
                localStorage.removeItem('crm_spreadsheet_id');
                localStorage.removeItem('companyName');
                localStorage.removeItem('companyLogo');
                localStorage.removeItem('brandColors');
                localStorage.removeItem('activeUser');

                // Show alert and redirect
                alert('⛔ Tu acceso ha sido revocado.\n\nContacta al administrador del negocio.');

                if (logout) {
                    await logout();
                }
                navigate('/login', { replace: true });
            }
        } catch (error) {
            console.error('Access guard error:', error);
            // Fail open on error - don't block user
        } finally {
            isChecking.current = false;
        }
    }, [user, checkUserAccess, logout, navigate, location.pathname]);

    // Run check on every route change
    useEffect(() => {
        verifyAccess();
    }, [location.pathname, verifyAccess]);

    return { verifyAccess };
};

export default useAccessGuard;
