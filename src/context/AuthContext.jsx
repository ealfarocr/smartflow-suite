import React, { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        // 1. Check for logged in user session
        const storedUser = localStorage.getItem('sre_user');
        if (storedUser) {
            setUser(JSON.parse(storedUser));
        }

        // 2. Ensure Admin User exists in 'users' list
        const storedUsers = localStorage.getItem('users');
        const adminUser = {
            name: 'Admin User',
            email: 'admin@signature.com',
            password: 'admin123',
            role: 'admin',
            avatar: 'https://ui-avatars.com/api/?name=Admin+User&background=D4B77D&color=fff'
        };

        if (!storedUsers) {
            localStorage.setItem('users', JSON.stringify([adminUser]));
        } else {
            const users = JSON.parse(storedUsers);
            const adminExists = users.find(u => u.email === 'admin@signature.com');
            if (!adminExists) {
                users.push(adminUser);
                localStorage.setItem('users', JSON.stringify(users));
            }
        }

        setLoading(false);
    }, []);

    const login = (email, password) => {
        const storedUsers = localStorage.getItem('users');
        if (!storedUsers) return false;

        const users = JSON.parse(storedUsers);
        const validUser = users.find(u => u.email === email && u.password === password);

        if (validUser) {
            // Remove password before saving to session
            const { password, ...userSession } = validUser;
            setUser(userSession);
            localStorage.setItem('sre_user', JSON.stringify(userSession));
            return true;
        }
        return false;
    };

    const logout = () => {
        setUser(null);
        localStorage.removeItem('sre_user');
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, loading }}>
            {!loading && children}
        </AuthContext.Provider>
    );
};
