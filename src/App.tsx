import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { AdminProvider, useAdmin } from "@/hooks/useAdmin";
import { lazy, Suspense, ReactNode, useState } from "react";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import SplashLoader from "./components/SplashLoader";
import Maintenance from "./pages/Maintenance";

const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Generate = lazy(() => import("./pages/Generate"));
const PaperView = lazy(() => import("./pages/PaperView"));
const Admin = lazy(() => import("./pages/Admin"));

const queryClient = new QueryClient();

function Protected({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center"><div className="h-10 w-10 rounded-full border-2 border-primary border-t-transparent animate-spin" /></div>;
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
}

function MaintenanceGate({ children }: { children: ReactNode }) {
  const { maintenance, loading, isAdmin } = useAdmin();
  if (loading) return null;
  if (maintenance?.enabled && !isAdmin) return <Maintenance />;
  return <>{children}</>;
}

const App = () => {
  const [splashDone, setSplashDone] = useState(false);
  return (
  <QueryClientProvider client={queryClient}>
    {!splashDone && <SplashLoader onDone={() => setSplashDone(true)} />}
    <TooltipProvider>
      <Sonner position="top-right" theme="dark" richColors />
      <BrowserRouter>
        <AuthProvider>
          <AdminProvider>
            <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="h-10 w-10 rounded-full border-2 border-primary border-t-transparent animate-spin" /></div>}>
              <Routes>
                <Route path="/" element={<MaintenanceGate><Index /></MaintenanceGate>} />
                <Route path="/auth" element={<MaintenanceGate><Auth /></MaintenanceGate>} />
                <Route path="/dashboard" element={<MaintenanceGate><Protected><Dashboard /></Protected></MaintenanceGate>} />
                <Route path="/generate" element={<MaintenanceGate><Protected><Generate /></Protected></MaintenanceGate>} />
                <Route path="/papers/:id" element={<MaintenanceGate><Protected><PaperView /></Protected></MaintenanceGate>} />
                <Route path="/admin" element={<Protected><Admin /></Protected>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </AdminProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  );
};

export default App;
