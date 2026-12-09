import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { startLogin } from "@/const";
import { useIsMobile } from "@/hooks/useMobile";
import {
  Activity,
  BarChart3,
  Building2,
  ChevronDown,
  ClipboardCheck,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  PanelLeft,
  Settings2,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

const menuItems = [
  { icon: LayoutDashboard, label: "Dashboard", path: "/" },
  { icon: Users, label: "Membros", path: "/membros" },
  { icon: Building2, label: "Unidades", path: "/unidades" },
  { icon: Dumbbell, label: "Modalidades", path: "/modalidades" },
  { icon: UserRound, label: "Turmas", path: "/turmas" },
  { icon: ClipboardCheck, label: "Matrículas", path: "/matriculas" },
  { icon: Activity, label: "Atividades", path: "/atividades" },
  { icon: ClipboardCheck, label: "Frequência", path: "/frequencia" },
  { icon: BarChart3, label: "Relatórios", path: "/relatorios" },
  { icon: ShieldCheck, label: "Administração", path: "/administracao" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { loading, user } = useAuth();
  if (loading) return <DashboardLayoutSkeleton />;
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#162B54] text-lg font-bold text-white">SF</div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">SIS FREQUÊNCIA</h1>
          <p className="mt-2 text-sm leading-6 text-slate-500">Entre com sua conta para administrar membros, atividades e chamadas.</p>
          <Button className="mt-7 w-full bg-[#2457D6] hover:bg-[#1e48b5]" onClick={() => startLogin()}>Entrar no sistema</Button>
        </div>
      </div>
    );
  }
  return (
    <SidebarProvider>
      <DashboardLayoutContent user={user}>{children}</DashboardLayoutContent>
    </SidebarProvider>
  );
}

function DashboardLayoutContent({ children, user }: { children: React.ReactNode; user: NonNullable<ReturnType<typeof useAuth>["user"]> }) {
  const [location, setLocation] = useLocation();
  const { logout } = useAuth();
  const { state, toggleSidebar } = useSidebar();
  const isMobile = useIsMobile();
  const activeItem = menuItems.find(item => item.path === location) ?? menuItems.find(item => location.startsWith(item.path) && item.path !== "/");
  const initials = (user.name || "U").split(" ").map(part => part[0]).slice(0, 2).join("").toUpperCase();
  const isAdmin = user.role === "admin" || user.accessRole === "admin";

  return (
    <div className="min-h-screen bg-[#f6f8fc]">
      <Sidebar collapsible="icon" className="border-r border-slate-200 bg-white">
        <SidebarHeader className="h-20 border-b border-slate-100 px-3">
          <div className="flex h-full items-center gap-3">
            <button onClick={toggleSidebar} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#162B54] text-sm font-bold text-white shadow-sm" aria-label="Recolher menu">SF</button>
            {state !== "collapsed" && <div className="min-w-0"><p className="truncate text-sm font-bold tracking-tight text-[#162B54]">SIS FREQUÊNCIA</p><p className="truncate text-[11px] text-slate-400">Gestão esportiva</p></div>}
          </div>
        </SidebarHeader>
        <SidebarContent className="px-2 py-4">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Navegação</p>
          <SidebarMenu>
            {menuItems.map(item => {
              const active = item.path === "/" ? location === "/" : location.startsWith(item.path);
              return <SidebarMenuItem key={item.path}><SidebarMenuButton isActive={active} tooltip={item.label} onClick={() => setLocation(item.path)} className="h-10 gap-3 rounded-xl px-3 text-slate-600 data-[active=true]:bg-blue-50 data-[active=true]:font-semibold data-[active=true]:text-[#2457D6]"><item.icon className="h-4 w-4" /><span>{item.label}</span></SidebarMenuButton></SidebarMenuItem>;
            })}
          </SidebarMenu>
        </SidebarContent>
        <SidebarFooter className="border-t border-slate-100 p-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild><button className="flex w-full items-center gap-3 rounded-xl p-1 text-left hover:bg-slate-50"><Avatar className="h-9 w-9 border border-blue-100"><AvatarFallback className="bg-blue-50 text-xs font-bold text-[#2457D6]">{initials}</AvatarFallback></Avatar>{state !== "collapsed" && <><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-700">{user.name || "Usuário"}</p><p className="truncate text-xs text-slate-400">{isAdmin ? "Administrador" : "Usuário"}</p></div><ChevronDown className="h-4 w-4 text-slate-400" /></>}</button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52"><DropdownMenuItem onClick={() => setLocation("/administracao")}><Settings2 className="mr-2 h-4 w-4" />Configurações</DropdownMenuItem><DropdownMenuItem onClick={() => logout()} className="text-red-600"><LogOut className="mr-2 h-4 w-4" />Sair</DropdownMenuItem></DropdownMenuContent>
          </DropdownMenu>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset>
        {isMobile && <div className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-white/95 px-3 backdrop-blur"><SidebarTrigger className="h-9 w-9" /><span className="text-sm font-semibold text-slate-700">{activeItem?.label || "SIS FREQUÊNCIA"}</span></div>}
        <header className="hidden h-16 items-center justify-between border-b border-slate-200 bg-white px-8 md:flex"><div><p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-400">SIS FREQUÊNCIA</p><h2 className="mt-1 text-lg font-bold text-slate-900">{activeItem?.label || "Dashboard"}</h2></div><div className="flex items-center gap-3"><div className="hidden text-right sm:block"><p className="text-sm font-semibold text-slate-700">{user.name || "Usuário"}</p><p className="text-xs text-slate-400">{isAdmin ? "Administrador" : "Consulta"}</p></div><Avatar className="h-9 w-9 border border-blue-100"><AvatarFallback className="bg-blue-50 text-xs font-bold text-[#2457D6]">{initials}</AvatarFallback></Avatar></div></header>
        <main className="p-4 sm:p-6 lg:p-8">{children}</main>
      </SidebarInset>
    </div>
  );
}
