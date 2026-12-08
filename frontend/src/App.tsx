import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { Compass } from 'lucide-react';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { Footer, MobileNav, Navbar } from './components/layout';
import { Overlays } from './components/overlays';
import { Empty } from './components/ui';
import { useApp } from './context/AppContext';
import Admin from './pages/Admin';
import { SearchOverlay } from './components/SearchOverlay';
import { Splash } from './components/Splash';
import { Healthy, Offers } from './pages/Browse';
import Checkout from './pages/Checkout';
import Home from './pages/Home';
import Orders from './pages/Orders';
import Profile from './pages/Profile';
import ResetPassword from './pages/ResetPassword';

export default function App() {
  const { pathname } = useLocation();
  const { setSearchOpen } = useApp();
  useEffect(() => { window.scrollTo(0, 0); setSearchOpen(false); }, [pathname, setSearchOpen]);
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <Navbar />
      <motion.main key={pathname} className="flex-1" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/healthy" element={<Healthy />} />
          <Route path="/offers" element={<Offers />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/orders/:number" element={<Orders />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="*" element={<div className="wrap pt-10"><Empty icon={Compass} title="Page not found"><Link to="/" className="btn-primary">Go home</Link></Empty></div>} />
        </Routes>
      </motion.main>
      <Footer />
      <MobileNav />
      <SearchOverlay />
      <Overlays />
      <Splash />
    </div>
  );
}
