import { Outlet, ScrollRestoration } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";

const Layout = () => (
   <div className="min-h-screen bg-dark text-light">
      <ScrollRestoration />
      <Navbar />
      <main className="min-h-screen px-4 pb-28 pt-24 sm:px-6 md:ml-60 md:px-8 md:pb-12">
         <div className="mx-auto max-w-7xl"><Outlet /></div>
      </main>
      <Footer />
   </div>
);
export default Layout;
