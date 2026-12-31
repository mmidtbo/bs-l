import { AppSidebar } from "@/components/AppSidebar";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { SiteHeader } from "@/components/navbar/site-header";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthProvider } from "@/contexts/AuthContext";
import { useAuth } from "@/hooks/useAuth";
import type { PetugasRole, User } from "@/lib/types";
import { AccountPage } from "@/pages/AccountPage";
import { BankSampahPage } from "@/pages/BankSampahPage";
import { HargaSampahPage } from "@/pages/HargaSampahPage";
import { HistoryPage } from "@/pages/HistoryPage";
import { JenisSampahPage } from "@/pages/JenisSampahPage";
import { LoginPage } from "@/pages/LoginPage";
import { PengepulPage } from "@/pages/PengepulPage";
import { PenimbanganPage } from "@/pages/PenimbanganPage";
import { PenjualanIndukPage } from "@/pages/PenjualanIndukPage";
import { PenjualanPengepulPage } from "@/pages/PenjualanPengepulPage";
import { PetugasPage } from "@/pages/PetugasPage";
import { WargaPage } from "@/pages/WargaPage";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { RekapWargaPage } from "./pages/RekapWargaPage";

function defaultPathForRole(user: User | null): string {
  if (user?.role === "petugas_bsu") return "/penimbangan";
  if (user?.role === "petugas_bsi") return "/penjualan-pengepul";
  return "/jenis-sampah";
}

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={defaultPathForRole(user)} replace />;
}

function RequireAuth() {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

function RequireRoles({ roles }: { roles: PetugasRole[] }) {
  const { user } = useAuth();

  if (!user || !roles.includes(user.role)) {
    return <Navigate to={defaultPathForRole(user)} replace />;
  }

  return <Outlet />;
}

function RequireAdmin() {
  const { user } = useAuth();

  if (user?.role !== "admin") {
    return <Navigate to="/" replace />;
  }
  if (user.isSuperUser === false) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}

function AppLayout() {
  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": "calc(var(--spacing) * 72)",
          "--header-height": "calc(var(--spacing) * 12)",
        } as React.CSSProperties
      }
    >
      <AppSidebar />
      <SidebarInset>
        <SiteHeader />

        <div className="flex flex-1 flex-col">
          <div className="@container/main flex flex-1 flex-col gap-2">
            <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
              <Outlet />
            </div>
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

function AppContent() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-svh flex items-center justify-center bg-muted/30">
        <div className="text-center space-y-3">
          <Skeleton className="h-12 w-12 rounded-xl mx-auto" />
          <Skeleton className="h-4 w-36 mx-auto" />
          <Skeleton className="h-3 w-28 mx-auto" />
        </div>
      </div>
    );
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? <Navigate to={defaultPathForRole(user)} replace /> : <LoginPage />
        }
      />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route index element={<HomeRedirect />} />
          <Route
            element={
              <RequireRoles roles={["admin", "petugas_bsu", "petugas_bsi"]} />
            }
          >
            <Route path="jenis-sampah" element={<JenisSampahPage />} />
            <Route path="harga-sampah" element={<HargaSampahPage />} />
            <Route path="bank-sampah" element={<BankSampahPage />} />
            <Route path="history" element={<HistoryPage />} />
          </Route>
          <Route element={<RequireRoles roles={["admin", "petugas_bsu"]} />}>
            <Route path="warga" element={<WargaPage />} />
            <Route path="rekap-warga" element={<RekapWargaPage />} />
            <Route path="penimbangan" element={<PenimbanganPage />} />
            <Route path="penjualan-induk" element={<PenjualanIndukPage />} />
          </Route>
          <Route element={<RequireRoles roles={["admin", "petugas_bsi"]} />}>
            <Route path="pengepul" element={<PengepulPage />} />
            <Route
              path="penjualan-pengepul"
              element={<PenjualanPengepulPage />}
            />
          </Route>
          <Route element={<RequireRoles roles={["admin"]} />}>
            <Route element={<RequireAdmin />}>
              <Route path="petugas" element={<PetugasPage />} />
            </Route>
          </Route>
          <Route path="account" element={<AccountPage />} />
        </Route>
      </Route>
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
