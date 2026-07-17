import { Menu } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { cn } from "../ui/utils";

export function Shell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F3F7FD] text-foreground">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onToggleCollapse={() => setCollapsed((v) => !v)}
      />
      <div
        style={{
          minHeight: "100vh",
          paddingLeft: collapsed ? "72px" : "248px",
          transition: "padding-left 0.25s cubic-bezier(0.4,0,0.2,1)",
        }}
      >
        <Topbar collapsed={collapsed} onToggleCollapse={() => setCollapsed((v) => !v)}>
          <button
            aria-label="Open navigation"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            style={{
              width: "36px",
              height: "36px",
              borderRadius: "9px",
              border: "1px solid #E2E8F0",
              background: "#F8FAFC",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              color: "#475569",
              marginRight: "8px",
            }}
          >
            <Menu size={16} />
          </button>
        </Topbar>
        <main
          style={{
            width: "100%",
            padding: "20px",
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
