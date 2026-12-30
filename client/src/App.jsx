import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { LoadingState } from './components/StateViews';
import Landing from './pages/Landing';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import Discover from './pages/Discover';
import Profile from './pages/Profile';
import PostsFeed from './pages/PostsFeed';
import PostDetail from './pages/PostDetail';
import Collaborations from './pages/Collaborations';
import CollaborationDetail from './pages/CollaborationDetail';
import Notifications from './pages/Notifications';
import Settings from './pages/Settings';
import AdminDashboard from './pages/AdminDashboard';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState message="Checking session…" />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function RequireAdmin({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingState message="Checking permissions…" />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Layout fullBleed><Landing /></Layout>} />
      <Route path="/login" element={<Layout><AuthPage mode="login" /></Layout>} />
      <Route path="/register" element={<Layout><AuthPage mode="register" /></Layout>} />
      <Route path="/discover" element={<Layout><Discover /></Layout>} />
      <Route path="/posts" element={<Layout><PostsFeed /></Layout>} />
      <Route path="/posts/:id" element={<Layout><PostDetail /></Layout>} />
      <Route path="/profile/:id" element={<Layout><Profile /></Layout>} />
      <Route path="/dashboard" element={<Layout><RequireAuth><Dashboard /></RequireAuth></Layout>} />
      <Route path="/collaborations" element={<Layout><RequireAuth><Collaborations /></RequireAuth></Layout>} />
      <Route path="/collaborations/:id" element={<Layout><RequireAuth><CollaborationDetail /></RequireAuth></Layout>} />
      <Route path="/notifications" element={<Layout><RequireAuth><Notifications /></RequireAuth></Layout>} />
      <Route path="/settings" element={<Layout><RequireAuth><Settings /></RequireAuth></Layout>} />
      <Route path="/admin" element={<Layout><RequireAdmin><AdminDashboard /></RequireAdmin></Layout>} />
      <Route path="*" element={<Layout><Navigate to="/" replace /></Layout>} />
    </Routes>
  );
}
