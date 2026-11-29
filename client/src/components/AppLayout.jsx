import { Outlet } from 'react-router-dom';
import Navbar from './Navbar.jsx';

// Shell for the app pages (navbar + centred container). The landing page
// renders outside of it so its hero can go full-bleed.
export default function AppLayout({ children }) {
  return (
    <>
      <Navbar />
      <main className="container">{children ?? <Outlet />}</main>
    </>
  );
}
