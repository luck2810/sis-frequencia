import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Router as WouterRouter, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";

function Router() {
  return <WouterRouter base={import.meta.env.BASE_URL}><Switch>
    <Route path="/" component={Home} />
    <Route path="/membros" component={Home} />
    <Route path="/unidades" component={Home} />
    <Route path="/modalidades" component={Home} />
    <Route path="/turmas" component={Home} />
    <Route path="/matriculas" component={Home} />
    <Route path="/atividades" component={Home} />
    <Route path="/frequencia" component={Home} />
    <Route path="/relatorios" component={Home} />
    <Route path="/administracao" component={Home} />
    <Route path="/404" component={NotFound} />
    <Route component={NotFound} />
  </Switch></WouterRouter>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><TooltipProvider><Toaster /><Router /></TooltipProvider></ThemeProvider></ErrorBoundary>;
}
