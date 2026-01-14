import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Receipt, BarChart3, Settings, LogOut, Hexagon, ChevronLeft, ChevronRight, LucideIcon, Repeat, Target } from 'lucide-react';
import { cn } from './ui/BrutalComponents';

interface SidebarLinkProps {
  to: string;
  icon: LucideIcon;
  label: string;
  isCollapsed: boolean;
}

const SidebarLink = ({ to, icon: Icon, label, isCollapsed }: SidebarLinkProps) => {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link 
      to={to} 
      className={cn(
        "flex items-center gap-4 px-6 py-4 border-b-3 border-brutal-border transition-colors group overflow-hidden whitespace-nowrap",
        isActive ? "bg-black text-white" : "hover:bg-brutal-muted hover:text-black",
        isCollapsed ? "justify-center px-2" : ""
      )}
      title={isCollapsed ? label : undefined}
    >
      <Icon className={cn("w-6 h-6 shrink-0", isActive ? "text-white" : "text-black")} strokeWidth={2.5} />
      <span className={cn(
        "font-bold uppercase tracking-wider text-sm transition-all duration-300",
        isCollapsed ? "w-0 opacity-0 hidden" : "w-auto opacity-100"
      )}>{label}</span>
      {!isCollapsed && (
        <span className="ml-auto opacity-0 group-hover:opacity-100 transition-opacity">→</span>
      )}
    </Link>
  );
};

export const Layout = ({ children }: { children?: React.ReactNode }) => {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className="min-h-screen bg-brutal-bg flex flex-col md:flex-row font-sans">
      {/* Sidebar */}
      <aside className={cn(
        "border-r-3 border-brutal-border flex flex-col shrink-0 sticky top-0 h-auto md:h-screen z-50 bg-white transition-all duration-300",
        isCollapsed ? "w-full md:w-20" : "w-full md:w-72"
      )}>
        {/* Collapse Toggle Button (Desktop) */}
        <button 
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="absolute -right-4 top-8 bg-white border-3 border-brutal-border w-8 h-8 flex items-center justify-center cursor-pointer hover:bg-brutal-muted shadow-hard z-50 hidden md:flex"
            title={isCollapsed ? "Expandir" : "Recolher"}
        >
            {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
        </button>

        <div className={cn(
            "border-b-3 border-brutal-border bg-white transition-all duration-300",
            isCollapsed ? "p-4" : "p-8"
        )}>
          <div className={cn("flex items-center gap-3", isCollapsed ? "justify-center" : "")}>
            <Hexagon className="w-10 h-10 fill-black stroke-black text-white shrink-0" strokeWidth={2} />
            {!isCollapsed && <h1 className="text-3xl font-black leading-none tracking-tighter truncate">GASTOS.IO</h1>}
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden">
          <SidebarLink to="/" icon={LayoutDashboard} label="Visão Geral" isCollapsed={isCollapsed} />
          <SidebarLink to="/transactions" icon={Receipt} label="Transações" isCollapsed={isCollapsed} />
          <SidebarLink to="/recorrencias" icon={Repeat} label="Recorrencias" isCollapsed={isCollapsed} />
          <SidebarLink to="/orcamentos" icon={Target} label="Orcamentos" isCollapsed={isCollapsed} />
          <SidebarLink to="/reports" icon={BarChart3} label="Relatórios" isCollapsed={isCollapsed} />
          <SidebarLink to="/settings" icon={Settings} label="Sistema" isCollapsed={isCollapsed} />
        </nav>

        <div className={cn(
            "border-t-3 border-brutal-border bg-brutal-muted transition-all duration-300",
            isCollapsed ? "p-4" : "p-6"
        )}>
          <div className={cn("flex items-center gap-3 mb-4", isCollapsed ? "justify-center" : "")}>
            <div className="w-10 h-10 border-2 border-brutal-border bg-white flex items-center justify-center font-black shrink-0">
              U
            </div>
            {!isCollapsed && (
                <div className="overflow-hidden">
                <p className="font-bold text-sm truncate">ADMIN_USUARIO</p>
                <p className="text-xs font-mono text-gray-500">PLANO PRO</p>
                </div>
            )}
          </div>
          <button className={cn(
            "flex items-center gap-2 text-xs font-bold uppercase hover:underline hover:text-brutal-positive transition-colors w-full",
            isCollapsed ? "justify-center" : ""
          )} title="Desconectar">
            <LogOut size={14} /> 
            {!isCollapsed && "Desconectar"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 bg-brutal-bg relative transition-all duration-300">
        <div className="absolute inset-0 pattern-grid pointer-events-none z-0" />
        <div className="relative z-10 p-4 md:p-8 lg:p-12 max-w-7xl mx-auto w-full">
           {children}
        </div>
      </main>
    </div>
  );
};
