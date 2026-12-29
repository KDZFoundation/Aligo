/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { getAppBasename } from './utils/appPaths';
import ErrorBoundary from './components/ErrorBoundary';
import Layout from './components/Layout';
import Home from './pages/Home';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import CompleteProfile from './pages/CompleteProfile';
import CreateProject from './pages/CreateProject';
import EditProject from './pages/EditProject';
import ProjectMarketplace from './pages/ProjectMarketplace';
import ProjectDetail from './pages/ProjectDetail';
import Profile from './pages/Profile';
import AboutPlatform from './pages/AboutPlatform';
import AboutUs from './pages/AboutUs';
import Contact from './pages/Contact';
import InfoPage from './pages/InfoPage';
import AdminAudit from './pages/AdminAudit';

function ScrollToHash() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.replace('#', ''));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AuthProvider>
          <BrowserRouter basename={getAppBasename()}>
            <ScrollToHash />
            <Routes>
              <Route path="/" element={<Layout />}>
                <Route index element={<Home />} />
                <Route path="auth" element={<Auth />} />
                <Route path="complete-profile" element={<CompleteProfile />} />
                <Route path="profile" element={<Profile />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="admin/audit" element={<AdminAudit />} />
                <Route path="create-project" element={<CreateProject />} />
                <Route path="edit-project/:id" element={<EditProject />} />
                <Route path="projects" element={<ProjectMarketplace />} />
                <Route path="projects/:id" element={<ProjectDetail />} />
                <Route path="about-platform" element={<AboutPlatform />} />
                <Route path="about-us" element={<AboutUs />} />
                <Route path="contact" element={<Contact />} />
                <Route path="ngo-zone" element={<InfoPage type="ngo-zone" />} />
                <Route path="business-zone" element={<InfoPage type="business-zone" />} />
                <Route path="privacy" element={<InfoPage type="privacy" />} />
                <Route path="terms" element={<InfoPage type="terms" />} />
                <Route path="*" element={<InfoPage type="not-found" />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
