import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { ShieldCheck, Lock, User, Mail, KeyRound } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { api } from "../services/api";

export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, status } = useAuth();
  const from = (location.state as any)?.from as string | undefined;
  const [step, setStep] = useState<"login" | "otp" | "verify" | "reset">("login");
  const [username, setUsername] = useState("Hema");
  const [password, setPassword] = useState("Hema@7877");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await login({ username, password, device_id: navigator.userAgent, device_name: "Browser" });
      navigate(from ?? "/", { replace: true });
    } catch (err: any) {
      setError(err?.response?.data?.detail ?? "Login failed");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 dark:bg-[#07111f] sm:p-8">
      <div className="mx-auto max-w-md">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6">
            <div className="mb-4 flex items-start gap-3">
              <div className="mt-1 rounded-full bg-teal-500/10 p-2 text-teal-600"><ShieldCheck size={18} /></div>
              <div>
                <h1 className="text-lg font-bold">Secure sign in</h1>
                <p className="text-sm text-slate-500">Refresh tokens, OTP, email verification, and session tracking.</p>
              </div>
            </div>
            {step === "login" && (
              <form onSubmit={onSubmit} className="space-y-4">
                <Field label="Username" icon={User} value={username} onChange={setUsername} />
                <Field label="Password" icon={Lock} type="password" value={password} onChange={setPassword} />
                {error && <div className="rounded-md bg-red-50 p-3 text-xs text-red-700">{error}</div>}
                <Button type="submit" className="h-10 w-full text-sm font-bold" disabled={status === "loading"}>Sign in</Button>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <span className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-slate-50 py-2 text-[11px] text-slate-500">OTP/Email verify not enabled</span>
                  <span className="inline-flex items-center justify-center rounded-md border border-slate-200 bg-slate-50 py-2 text-[11px] text-slate-500">Use Username/Password</span>
                </div>
              </form>
            )}

          </Card>
        </motion.div>
      </div>
    </div>
  );
}

function Field({ label, icon: Icon, value, onChange, type = "text" }: any) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300"><Icon size={14} /> {label}</span>
      <input className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-white" type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
