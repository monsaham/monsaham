import { Navigate, Route, Routes } from 'react-router-dom';
import Alerts from './pages/Alerts.jsx';
import Login from './pages/Login.jsx';
import Overview from './pages/Overview.jsx';
import StockDetail from './pages/StockDetail.jsx';
import Upgrade from './pages/Upgrade.jsx';

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/overview" element={<Overview />} />
      <Route path="/alerts" element={<Alerts />} />
      <Route path="/stocks/:symbol" element={<StockDetail />} />
      <Route path="/upgrade" element={<Upgrade />} />
    </Routes>
  );
}

export default App;
