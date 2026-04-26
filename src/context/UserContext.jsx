import React, { createContext, useContext, useState, useEffect } from 'react';
import { useFirebase } from './FirebaseContext';
import { isMasterAdmin } from '../config/masterAdminConfig';

const UserContext = createContext();

export const useUser = () => useContext(UserContext);

export const UserProvider = ({ children }) => {
    const { fetchUsers, logSessionStart, logSessionEnd, user: googleUser, logout: firebaseLogout, createUser: firebaseCreateUser, syncUser: firebaseSyncUser, deleteFirestoreUser: firebaseDeleteUser } = useFirebase();

    const [users, setUsers] = useState([]);
    const [currentUser, setCurrentUser] = useState(null);
    const [loading, setLoading] = useState(true);

    // Sync Google User to Current User happens in FirebaseContext primarily,
    // but we can listen to googleUser changes here if we want to sync local 'users' list logic.
    // However, Firebase Authentication handles the session state mostly.
    // We'll keep this simple: if googleUser changes, we update our local pointer.

    useEffect(() => {
        if (googleUser) {
            // Normalize Firebase User to App User Structure
            const normalizedUser = {
                ...googleUser,
                id: googleUser.uid,
                name: googleUser.displayName || googleUser.email.split('@')[0],
                email: googleUser.email,
                avatar: googleUser.photoURL,
                role: isMasterAdmin(googleUser.email) ? 'admin' : 'user'
            };
            setCurrentUser(normalizedUser);
            // Verify if this google user is in our 'users' list, if not add them?
            // For now, we trust Firebase Auth.
        } else {
            // If firebase says no user, then no user.
            // But we might have a 'local' session from previous run if offline?
            // Actually, Firebase SDK handles persistence.
            // If explicit disconnect happened:
            // setCurrentUser(null);
        }
    }, [googleUser]);

    // Sync Users from Firebase (Firestore)
    const syncUsers = async () => {
        if (!fetchUsers) return { status: 'error', message: 'Firebase not ready' };
        setLoading(true);
        try {
            const cloudUsers = await fetchUsers(); // This returns array of user objects from Firestore

            if (!cloudUsers) return { status: 'error', message: 'Error fetching users.' };

            setUsers(cloudUsers);
            localStorage.setItem('users', JSON.stringify(cloudUsers));
            return { status: 'success', message: `Usuarios sincronizados: ${cloudUsers.length}` };

        } catch (error) {
            console.error("Error syncing users:", error);
            return { status: 'error', message: `Error interno: ${error.message}` };
        } finally {
            setLoading(false);
        }
    };

    // Initial Load


    useEffect(() => {
        const initAuth = async () => {
            try {
                // 1. Load from LocalStorage (Fast Cache)
                const storedUsers = localStorage.getItem('users');
                if (storedUsers) {
                    try {
                        const parsed = JSON.parse(storedUsers);
                        if (Array.isArray(parsed)) setUsers(parsed);
                    } catch (e) {
                        console.error("Error parsing stored users", e);
                    }
                }

                // 2. Sync from Firebase
                // IMPORTANT: Always sync to get the latest list for the current company context
                await syncUsers();

                // Load Active Session (Handled by Firebase Auth mostly, but check local storage too)
                const storedSession = localStorage.getItem('activeUser');
                if (storedSession && !googleUser) {
                    // Only use stored session if googleUser isn't already set (avoid conflict)
                    setCurrentUser(JSON.parse(storedSession));
                }
            } catch (error) {
                console.error("Error initializing auth:", error);
            } finally {
                setLoading(false);
            }
        };

        // Always run init to ensure users list is populated, 
        // regardless of whether we have a session or not.
        initAuth();
    }, [googleUser]); // Depend on googleUser to react to auth state changes

    const updateLastActivity = async () => {
        if (currentUser) {
            const now = new Date().toISOString();
            const updatedUser = { ...currentUser, lastActivity: now };

            // Update current user state
            setCurrentUser(updatedUser);
            localStorage.setItem('activeUser', JSON.stringify(updatedUser));

            // Update in users list
            const updatedUsers = users.map(u => u.id === currentUser.id ? { ...u, lastActivity: now } : u);
            setUsers(updatedUsers);
            localStorage.setItem('users', JSON.stringify(updatedUsers));

            // Sync to Firebase (Fire and forget)
            if (firebaseUpdateUser) firebaseUpdateUser(currentUser.id, { lastActivity: now }).catch(console.error);

        }
    };

    const login = async (email, password) => {
        const normalizedEmail = String(email).trim().toLowerCase();
        const normalizedPassword = String(password).trim();

        const user = users.find(u =>
            String(u.email).trim().toLowerCase() === normalizedEmail &&
            String(u.password).trim() === normalizedPassword
        );

        if (user) {
            const now = new Date().toISOString();

            // Start Session Logging (Non-blocking)
            let sessionId = null;
            if (logSessionStart) {
                logSessionStart(user).then(id => {
                    // Session started in background
                }).catch(e => console.error("Session start log error:", e));
            }

            const sessionUser = { ...user, lastActivity: now, sessionId };
            setCurrentUser(sessionUser);
            localStorage.setItem('activeUser', JSON.stringify(sessionUser));

            // Update last activity in main list too
            const updatedUsers = users.map(u => u.id === user.id ? { ...u, lastActivity: now } : u);
            setUsers(updatedUsers);
            try {
                localStorage.setItem('users', JSON.stringify(updatedUsers));
                if (updateUserInSheet) updateUserInSheet(sessionUser).catch(e => console.error("Update user sheet error:", e));
            } catch (e) {
                console.error("Error saving users (login):", e);
            }

            return true;
        }
        return false;
    };

    const logout = async () => {
        try {
            if (currentUser && logSessionEnd) {
                // Attempt to log session end, but don't block logout if it fails
                logSessionEnd(currentUser.id, currentUser.sessionId).catch(err => console.error("Session log error:", err));
            }
        } catch (e) {
            console.error("Logout error:", e);
        } finally {
            // Always clear local state and disconnect
            setCurrentUser(null);
            localStorage.removeItem('activeUser');
            setCurrentUser(null);
            localStorage.removeItem('activeUser');
            if (firebaseLogout) firebaseLogout();
        }
    };

    const switchUser = async (user) => {
        if (user) {
            // End previous session (Non-blocking)
            if (currentUser && logSessionEnd) {
                logSessionEnd(currentUser.id, currentUser.sessionId).catch(err => console.error("Session log error:", err));
            }

            // Start new session (Non-blocking / Optimistic)
            let sessionId = null;
            if (logSessionStart) {
                try {
                    // We still await start to try and get the ID if it's fast, 
                    // but we could make this non-blocking too if needed. 
                    // For now, let's keep it awaited but handle errors gracefully.
                    // Actually, to be truly fast, we should NOT await it.
                    logSessionStart(user).then(id => {
                        // Background
                    }).catch(e => console.error("Error logging session start:", e));
                } catch (e) {
                    console.error("Error logging session start:", e);
                }
            }

            const sessionUser = { ...user, lastActivity: new Date().toISOString(), sessionId };
            setCurrentUser(sessionUser);
            localStorage.setItem('activeUser', JSON.stringify(sessionUser));

            // Update last activity
            const updatedUsers = users.map(u => u.id === user.id ? { ...u, lastActivity: new Date().toISOString() } : u);
            setUsers(updatedUsers);
            try {
                localStorage.setItem('users', JSON.stringify(updatedUsers));
                if (updateUserInSheet) updateUserInSheet(sessionUser).catch(e => console.error("Update user sheet error:", e));
            } catch (e) {
                console.error("Error saving users (switch):", e);
            }
            return true;
        }
        return false;
    };

    const createUser = async (userData) => {
        // Use Firebase createUser
        if (!firebaseCreateUser) return false;

        const result = await firebaseCreateUser(userData.email, userData.password, userData);
        if (result.success) {
            // Update local list
            const newUser = { ...userData, id: result.user.uid, role: userData.role || 'viewer' };
            const updatedUsers = [...users, newUser];
            setUsers(updatedUsers);
            localStorage.setItem('users', JSON.stringify(updatedUsers));
            return true;
        } else {
            console.error("Create user failed:", result.error);
            alert("Error al crear usuario: " + result.error);
            return false;
        }
    };

    const updateUser = async (id, updates) => {
        const updatedUsers = users.map(u => u.id === id ? { ...u, ...updates } : u);
        setUsers(updatedUsers);
        try {
            localStorage.setItem('users', JSON.stringify(updatedUsers));

            // If updating self, update session too
            if (currentUser && currentUser.id === id) {
                const updatedSession = { ...currentUser, ...updates };
                setCurrentUser(updatedSession);
                localStorage.setItem('activeUser', JSON.stringify(updatedSession));
            }

            // PERSIST TO FIREBASE
            if (firebaseSyncUser) {
                // Find the full user object to ensure we have all fields
                const userToSync = updatedUsers.find(u => u.id === id);
                if (userToSync) {
                    // SANITIZATION: Firestore crashes on 'undefined' values. 
                    // Remove them by serializing.
                    const cleanUser = JSON.parse(JSON.stringify(userToSync));
                    await firebaseSyncUser(cleanUser);
                    console.log("✅ User updated in Firebase:", cleanUser.email);
                }
            }
        } catch (e) {
            console.error("Error updating user:", e);
            alert(`Error al actualizar usuario: ${e.message || e}`);
        }
    };

    const deleteUser = async (id) => {
        // Find user if possible for validation, but don't require it for deletion
        const userToDelete = users.find(u => u.id === id);

        // Safety Checks
        // 1. Prevent deleting self
        if (currentUser && currentUser.id === id) {
            alert("⛔ No puedes eliminar tu propia cuenta mientras estás logueado.");
            return;
        }

        // 2. Verified: Master Admin Email Check Removed
        // (Allows deleting secondary licenses with same email)
        const IS_MASTER_ADMIN = isMasterAdmin(currentUser?.email);

        // 3. Owner Protection: Only Master Admin can delete other Owners
        if (userToDelete && userToDelete.role === 'owner' && !IS_MASTER_ADMIN) {
            alert("⛔ ACCESO DENEGADO\n\nSolo el Administrador Principal puede eliminar cuentas de Dueño (Owner).");
            return;
        }

        try {
            // Persistent Delete (Available globally via FirebaseContext)
            if (firebaseDeleteUser) {
                await firebaseDeleteUser(id);
                console.log(`✅ User ${id} deleted from Firebase.`);
            }

            // Optimistic Local Update
            const updatedUsers = users.filter(u => u.id !== id);
            setUsers(updatedUsers);
            localStorage.setItem('users', JSON.stringify(updatedUsers));
        } catch (error) {
            console.error("Delete user error:", error);
            alert("Error al eliminar de base de datos: " + error.message);
        }
    };

    const saveMetaToken = async (tokenData) => {
        if (!currentUser) return;
        const updates = {
            metaAccessToken: tokenData.accessToken,
            metaTokenExpiry: tokenData.expiresIn ? (Date.now() + tokenData.expiresIn * 1000) : null,
            metaConnected: true
        };
        return updateUser(currentUser.id, updates);
    };

    const saveAdAccount = async (accountData) => {
        if (!currentUser) return;
        return updateUser(currentUser.id, {
            metaAdAccountId: accountData.id,
            metaAdAccountName: accountData.name,
            metaCurrency: accountData.currency
        });
    };

    const saveMetaAppId = async (appId) => {
        if (!currentUser) return;
        return updateUser(currentUser.id, { metaAppId: appId });
    };

    return (
        <UserContext.Provider value={{
            users,
            currentUser,
            loading,
            login,
            logout,
            switchUser,
            createUser,
            updateUser,
            deleteUser,
            updateLastActivity,
            syncUsers,
            saveMetaToken,
            saveAdAccount,
            saveMetaAppId,
            saveUserProfile: async (user) => {
                if (firebaseSyncUser) {
                    return firebaseSyncUser(user);
                }
                return null;
            }
        }}>
            {children}
        </UserContext.Provider>
    );
};
