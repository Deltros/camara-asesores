import { Routes, Route } from "react-router-dom";
import { AppShell } from "@mantine/core";
import { AuthProvider } from "./contexts/AuthContext";
import Navbar from "./components/Navbar";
import Dashboard from "./pages/Dashboard";
import DiputadosList from "./pages/DiputadosList";
import DiputadoView from "./pages/DiputadoView";
import AsesoresList from "./pages/AsesoresList";
import AsesorView from "./pages/AsesorView";
import Admin from "./pages/Admin";

export default function App() {
  return (
    <AuthProvider>
      <AppShell header={{ height: 60 }} padding="md">
        <AppShell.Header>
          <Navbar />
        </AppShell.Header>
        <AppShell.Main>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/diputados" element={<DiputadosList />} />
            <Route path="/diputado/:id" element={<DiputadoView />} />
            <Route path="/asesores" element={<AsesoresList />} />
            <Route path="/asesor/:id" element={<AsesorView />} />
            <Route path="/admin" element={<Admin />} />
          </Routes>
        </AppShell.Main>
      </AppShell>
    </AuthProvider>
  );
}
