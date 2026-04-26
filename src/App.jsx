import React, { Suspense } from 'react';
import { HashRouter as Router } from 'react-router-dom';
import { FirebaseProvider } from './context/FirebaseContext';
import { DataProvider } from './context/DataContext';
import { UserProvider, useUser } from './context/UserContext';
import { GoogleProvider } from './context/GoogleContext'; // Import GoogleProvider
import { ThemeProvider } from './context/ThemeContext';
import { NotificationProvider } from './context/NotificationContext';
import { LicenseProvider, useLicense } from './context/LicenseContext';
import { ConversationProvider } from './context/ConversationContext';
import './i18n';
import AnimatedRoutes from './components/AnimatedRoutes';
import ErrorBoundary from './components/ErrorBoundary';
import LoadingSpinner from './components/UI/LoadingSpinner';






import { deleteSignatureLeads } from './utils/tempDeleteLeads';

if (typeof window !== 'undefined') {
  window.deleteSignatureLeads = deleteSignatureLeads;
  console.log('🔥 UTILIDAD DE BORRADO CARGADA: Ejecuta "await window.deleteSignatureLeads()" en la consola para borrar los leads de Signature Real Estate.');
}

function App() {
  return (
    <ErrorBoundary>
      <Router>
        <LicenseProvider>
          <FirebaseProvider>
            <UserProvider>
              <GoogleProvider> {/* Added GoogleProvider */}
                <NotificationProvider>
                  <DataProvider>
                    <ThemeProvider>
                      <ConversationProvider>
                        <AnimatedRoutes />
                      </ConversationProvider>
                    </ThemeProvider>
                  </DataProvider>
                </NotificationProvider>
              </GoogleProvider>
            </UserProvider>
          </FirebaseProvider>
        </LicenseProvider>
      </Router>
    </ErrorBoundary>
  );
}

export default App;
