import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Shell } from "../components/layout/Shell";
import { appRoutes } from "../routes/routes";
import { AuthProvider } from "../auth/AuthContext";
import { AlertsQuickActionsProvider } from "../context/AlertsQuickActionsContext";
import { ToastProvider } from "../components/ui/Toast";
import { useEffect } from "react";
import { Suspense } from "react";

export function App() {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.log("[apiBaseCheck] VITE_API_BASE_URL=", import.meta.env.VITE_API_BASE_URL);
    // eslint-disable-next-line no-console
    console.log("[apiBaseCheck] window.location=", window.location.href);
  }, []);

  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AlertsQuickActionsProvider>
            <Shell>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {appRoutes.map((route) => (
                    <Route key={route.path} path={route.path} element={route.element} />
                  ))}
                </Routes>
              </Suspense>
            </Shell>
          </AlertsQuickActionsProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

function RouteFallback() {
  return (
    <div className="space-y-4">
      <div className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white" />
      <div className="grid gap-4 md:grid-cols-3">
        <div className="h-32 animate-pulse rounded-lg border border-slate-200 bg-white" />
        <div className="h-32 animate-pulse rounded-lg border border-slate-200 bg-white" />
        <div className="h-32 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    </div>
  );
}


