import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import StreakLoader from './StreakLoader';

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <StreakLoader label="Signing you in..." />;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}
