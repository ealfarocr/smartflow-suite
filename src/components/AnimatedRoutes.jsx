import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useLicense } from '../context/LicenseContext';
import { useUser } from '../context/UserContext';
import LoadingSpinner from './UI/LoadingSpinner'; // Import new Spinner
import PageTransition from './UI/PageTransition';
import TrialExpiredScreen from './TrialExpiredScreen';
import { isMasterAdmin, isMasterSimulating } from '../config/masterAdminConfig';

// Lazy Import Components for Code Splitting
const Layout = lazy(() => import('./Layout/Layout'));
const Dashboard = lazy(() => import('../pages/Dashboard'));
const Clients = lazy(() => import('../pages/Clients'));
const Leads = lazy(() => import('../pages/Leads'));
const Conversations = lazy(() => import('../pages/Conversations'));
const Properties = lazy(() => import('../pages/Properties'));
const Orders = lazy(() => import('../pages/Orders'));
const Agenda = lazy(() => import('../pages/Agenda'));
const Integrations = lazy(() => import('../pages/Integrations'));
const Settings = lazy(() => import('../pages/Settings'));
const Users = lazy(() => import('../pages/Users'));
const PropertyLeads = lazy(() => import('../pages/PropertyLeads'));
const MasterAdmin = lazy(() => import('../pages/MasterAdmin'));
const Login = lazy(() => import('../pages/Login'));
const PropertyPDFApp = lazy(() => import('../products/PropertyPDF/PropertyPDFApp'));
const ReportsPROApp = lazy(() => import('../products/ReportsPRO/ReportsPROApp'));
const MobileNotifications = lazy(() => import('../pages/MobileNotifications'));
const MobileSearch = lazy(() => import('../pages/MobileSearch'));

// Protected Route Component
const RequireAuth = ({ children }) => {
    const { licenseStatus, loading, trialExpired } = useLicense();
    const { currentUser, users } = useUser();
    const location = useLocation();

    if (loading) {
        return <LoadingSpinner />;
    }

    // Trial expired — show upgrade wall instead of login redirect
    if (licenseStatus === 'trial_expired' || trialExpired) {
        return <TrialExpiredScreen />;
    }

    // Allow access if license is valid, trial active, OR if user is a recognized team member
    const isTeamMember = currentUser && users.some(u => String(u.email).toLowerCase() === String(currentUser.email).toLowerCase());
    const hasValidAccess = licenseStatus === 'valid' || licenseStatus === 'trial';

    if (!hasValidAccess && !isTeamMember) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return children;
};

const AnimatedRoutes = () => {
    const { currentUser } = useUser();
    const location = useLocation();

    return (
        <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
                <Route path="/" element={
                    <RequireAuth>
                        <Layout />
                    </RequireAuth>
                }>
                    <Route index element={
                        <RequireAuth>
                            <PageTransition>
                                {(() => {
                                    const isMaster = isMasterAdmin(currentUser?.email);
                                    const isSimulating = isMasterSimulating();

                                    // If Master Admin => Go to Master Panel UNLESS they are viewing a specific business
                                    if (isMaster && !isSimulating) {
                                        return <Navigate to="/master-admin" replace />;
                                    }

                                    // Otherwise => Go to Dashboard
                                    return <Navigate to="/dashboard" replace />;
                                })()}
                            </PageTransition>
                        </RequireAuth>
                    } />
                    <Route path="dashboard" element={<PageTransition><Dashboard /></PageTransition>} />
                    <Route path="clients" element={<PageTransition><Clients /></PageTransition>} />
                    <Route path="leads" element={<PageTransition><Leads /></PageTransition>} />
                    <Route path="conversations" element={<PageTransition><Conversations /></PageTransition>} />
                    <Route path="properties" element={<PageTransition><Properties /></PageTransition>} />
                    <Route path="properties/:propertyId/leads" element={<PageTransition><PropertyLeads /></PageTransition>} />
                    <Route path="orders" element={<PageTransition><Orders /></PageTransition>} />
                    <Route path="agenda" element={<PageTransition><Agenda /></PageTransition>} />
                    <Route path="integrations" element={<PageTransition><Integrations /></PageTransition>} />
                    <Route path="settings" element={<PageTransition><Settings /></PageTransition>} />
                    <Route path="users" element={<PageTransition><Users /></PageTransition>} />
                    <Route path="master-admin" element={<PageTransition><MasterAdmin /></PageTransition>} />
                    <Route path="master-admin/:tab" element={<PageTransition><MasterAdmin /></PageTransition>} />
                </Route>
                <Route path="/login" element={<PageTransition><Login /></PageTransition>} />

                {/* Independent Products - Protected but outside Main Layout */}
                <Route path="/pdf-creator" element={
                    <RequireAuth>
                        <Suspense fallback={<LoadingSpinner />}>
                            <PageTransition>
                                <PropertyPDFApp />
                            </PageTransition>
                        </Suspense>
                    </RequireAuth>
                } />
                <Route path="/reports-pro" element={
                    <RequireAuth>
                        <Suspense fallback={<LoadingSpinner />}>
                            <PageTransition>
                                <ReportsPROApp />
                            </PageTransition>
                        </Suspense>
                    </RequireAuth>
                } />

                {/* Mobile Specific Routes */}
                <Route path="/notifications" element={
                    <RequireAuth>
                        <Suspense fallback={<LoadingSpinner />}>
                            <PageTransition>
                                <MobileNotifications />
                            </PageTransition>
                        </Suspense>
                    </RequireAuth>
                } />
                <Route path="/search" element={
                    <RequireAuth>
                        <Suspense fallback={<LoadingSpinner />}>
                            <PageTransition>
                                <MobileSearch />
                            </PageTransition>
                        </Suspense>
                    </RequireAuth>
                } />
            </Routes>
        </AnimatePresence>
    );
};

export default AnimatedRoutes;
