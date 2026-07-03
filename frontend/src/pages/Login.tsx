import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, Lock, User } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, status } = useAuth();

  const from = (location.state as any)?.from as string | undefined;

  const [username, setUsername] = useState("Hema");
  const [password, setPassword] = useState("Hema@7877");

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login({ username, password });
      navigate(from ?? "/", { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 dark:bg-[#07111f] sm:p-8">
      <div className="mx-auto max-w-md">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6">
            <div className="mb-4 flex items-start gap-3">
              <div className="mt-1 rounded-full bg-teal-500/10 p-2 text-teal-600">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h1 className="text-lg font-bold">Sign in</h1>
                <p className="text-sm text-slate-500">JWT authentication for protected features.</p>
              </div>
            </div>

            <form onSubmit={onSubmit} className="space-y-4">
              <label className="block">
                <span className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <User size={14} /> Username
                </span>
                <input
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-white"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                />
              </label>

              <label className="block">
                <span className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <Lock size={14} /> Password
                </span>
                <input
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-white"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
              </label>

              {error && <div className="rounded-md bg-red-50 p-3 text-xs text-red-700">{error}</div>}

              <Button
                type="submit"
                disabled={submitting || status === "loading"}
                className="h-10 w-full text-sm font-bold"
              >
                {submitting ? "Signing in..." : "Sign in"}
              </Button>

              <p className="text-[11px] text-slate-500">
                If you’re using the enterprise seed flow, ensure env vars are set on backend so an admin user exists.
              </p>
            </form>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}

