import { Navigate, Route, Routes } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Alerts from './pages/Alerts.jsx';
import Login from './pages/Login.jsx';
import Overview from './pages/Overview.jsx';
import StockDetail from './pages/StockDetail.jsx';
import Upgrade from './pages/Upgrade.jsx';

function HomeRedirect() {
  const { isAuthenticated } = useAuth();
  return <Navigate to={isAuthenticated ? '/overview' : '/login'} replace />;
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<HomeRedirect />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/overview" element={<Overview />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/stocks/:symbol" element={<StockDetail />} />
          <Route path="/upgrade" element={<Upgrade />} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}

export default App;
