import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Receipt, BarChart3, Settings, LogOut, Hexagon, ChevronLeft, ChevronRight, LucideIcon, Repeat, Target, Menu, X } from 'lucide-react';
import { cn } from './ui/BrutalComponents';

interface SidebarLinkProps {
  to: string;
  icon: LucideIcon;
  label: string;
  isCollapsed: boolean;
  onNavigate?: () => void;
}

const SidebarLink = ({ to, icon: Icon, label, isCollapsed, onNavigate }: SidebarLinkProps) => {
  const location = useLocation();
  const isActive = location.pathname === to;

  return (
    <Link 
      to={to} 
      onClick={onNavigate}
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  return (
    <div className="min-h-screen bg-brutal-bg flex flex-col md:flex-row font-sans">
      {/* Mobile Header */}
      <header className="md:hidden fixed top-0 left-0 right-0 z-[60] bg-white border-b-3 border-brutal-border flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-3">
          <Hexagon className="w-8 h-8 fill-black stroke-black text-white shrink-0" strokeWidth={2} />
          <h1 className="text-xl font-black leading-none tracking-tighter">GASTOS.IO</h1>
        </div>
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="w-10 h-10 border-3 border-brutal-border bg-white flex items-center justify-center hover:bg-brutal-muted shadow-hard"
          aria-label={isMobileMenuOpen ? "Fechar menu" : "Abrir menu"}
        >
          {isMobileMenuOpen ? <X size={24} strokeWidth={2.5} /> : <Menu size={24} strokeWidth={2.5} />}
        </button>
      </header>

      {/* Mobile Backdrop */}
      {isMobileMenuOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/50 z-40"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "border-r-3 border-brutal-border flex flex-col shrink-0 bg-white transition-all duration-300",
        // Mobile & Desktop: fixed sidebar
        "fixed inset-y-0 left-0 z-50 w-72 transform",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full",
        "md:translate-x-0 md:h-screen",
        isCollapsed ? "md:w-20" : "md:w-72"
      )}>
        <div className={cn(
            "border-b-3 border-brutal-border bg-white transition-all duration-300 relative",
            isCollapsed ? "p-2 md:p-4" : "p-4 md:p-8"
        )}>
          <div className={cn("flex items-center gap-3", isCollapsed ? "justify-center" : "")}>
            <Hexagon className="hidden md:block w-10 h-10 fill-black stroke-black text-white shrink-0" strokeWidth={2} />
            {!isCollapsed && <h1 className="text-3xl font-black leading-none tracking-tighter truncate">GASTOS.IO</h1>}
          </div>
          {/* Collapse Toggle Button (Desktop) */}
          <button 
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 bg-white border-3 border-brutal-border w-8 h-8 items-center justify-center cursor-pointer hover:bg-brutal-muted shadow-hard hidden md:flex"
              title={isCollapsed ? "Expandir" : "Recolher"}
          >
              {isCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto overflow-x-hidden">
          <SidebarLink to="/" icon={LayoutDashboard} label="Visao Geral" isCollapsed={isCollapsed} onNavigate={closeMobileMenu} />
          <SidebarLink to="/transactions" icon={Receipt} label="Transacoes" isCollapsed={isCollapsed} onNavigate={closeMobileMenu} />
          <SidebarLink to="/recorrencias" icon={Repeat} label="Recorrencias" isCollapsed={isCollapsed} onNavigate={closeMobileMenu} />
          <SidebarLink to="/orcamentos" icon={Target} label="Orcamentos" isCollapsed={isCollapsed} onNavigate={closeMobileMenu} />
          <SidebarLink to="/reports" icon={BarChart3} label="Relatorios" isCollapsed={isCollapsed} onNavigate={closeMobileMenu} />
          <SidebarLink to="/settings" icon={Settings} label="Sistema" isCollapsed={isCollapsed} onNavigate={closeMobileMenu} />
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
      <main className={cn(
        "flex-1 flex flex-col min-w-0 bg-brutal-bg relative transition-all duration-300 pt-16 md:pt-0",
        isCollapsed ? "md:ml-20" : "md:ml-72"
      )}>
        <div className="absolute inset-0 pattern-grid pointer-events-none z-0" />
        <div className="relative z-10 p-4 md:p-8 lg:p-12 max-w-7xl mx-auto w-full">
           {children}
        </div>
      </main>
    </div>
  );
};
