import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';

// Shell for the app pages. Most pages sit in the centred container; `bleed`
// pages (e.g. Discover) lay out their own full-width sections.
export default function AppLayout({ children, bleed = false }) {
  return (
    <>
      <Navbar />
      <main className={bleed ? 'app-bleed' : 'container'}>{children ?? <Outlet />}</main>
    </>
  );
}
