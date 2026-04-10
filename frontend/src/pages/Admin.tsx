import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Container,
  Title,
  TextInput,
  PasswordInput,
  Button,
  Card,
  Alert,
  Group,
  Text,
  Progress,
  Badge,
  Stack,
  Table,
  Tabs,
  SimpleGrid,
  Paper,
  Accordion,
  ThemeIcon,
  Skeleton,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import {
  IconAlertCircle,
  IconCheck,
  IconRefresh,
  IconLogin,
  IconShield,
  IconUsers,
  IconDatabase,
  IconCalendar,
  IconUser,
} from "@tabler/icons-react";
import { useAuth } from "../contexts/AuthContext";
import client from "../api/client";

// ---------------------------------------------------------------------------
// Login form
// ---------------------------------------------------------------------------
function LoginForm() {
  const { login } = useAuth();
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!user || !pass) return;
    setLoading(true);
    setError("");
    const ok = await login(user, pass);
    if (!ok) setError("Credenciales incorrectas. Revisa usuario y contraseña.");
    setLoading(false);
  };

  return (
    <Container size="xs" mt={60}>
      <Card withBorder shadow="md" radius="md" p="xl">
        <Stack align="center" gap="xs" mb="xl">
          <ThemeIcon size={52} radius="xl" variant="light" color="indigo">
            <IconShield size={28} />
          </ThemeIcon>
          <Title order={3}>Panel de Administración</Title>
          <Text c="dimmed" size="sm" ta="center">
            Acceso restringido
          </Text>
        </Stack>

        <Stack gap="md">
          <TextInput
            label="Usuario"
            placeholder="admin"
            value={user}
            onChange={(e) => setUser(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          />
          <PasswordInput
            label="Contraseña"
            placeholder="••••••••"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleLogin()}
          />
          {error && (
            <Alert icon={<IconAlertCircle />} color="red">
              {error}
            </Alert>
          )}
          <Button
            fullWidth
            loading={loading}
            onClick={handleLogin}
            leftSection={<IconLogin size={16} />}
          >
            Ingresar
          </Button>
        </Stack>
      </Card>
    </Container>
  );
}

// ---------------------------------------------------------------------------
// Normalizations table
// ---------------------------------------------------------------------------
function NormalizationTable({ data }: { data: { id: number; nombre_normalizado: string; variantes: string[] }[] }) {
  if (data.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="lg">
        Sin agrupaciones que mostrar. Los datos aparecerán aquí después del scraping.
      </Text>
    );
  }
  return (
    <Table striped highlightOnHover>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>Nombre canónico</Table.Th>
          <Table.Th>Variantes encontradas</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {data.map((row) => (
          <Table.Tr key={row.id}>
            <Table.Td fw={600}>
              {row.nombre_normalizado
                .split(" ")
                .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
                .join(" ")}
            </Table.Td>
            <Table.Td>
              <Group gap="xs">
                {(row.variantes || []).map((v, i) => (
                  <Badge key={i} variant="light" size="sm">
                    {v}
                  </Badge>
                ))}
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
}

// ---------------------------------------------------------------------------
// Admin panel
// ---------------------------------------------------------------------------
function AdminPanel() {
  const { logout } = useAuth();

  const { data: stats, isLoading: loadingStats } = useQuery({
    queryKey: ["admin-stats"],
    queryFn: () => client.get("/api/admin/stats").then((r) => r.data),
  });

  const { data: scrapeStatus, refetch: refetchStatus } = useQuery({
    queryKey: ["scrape-status"],
    queryFn: () => client.get("/api/admin/scrape/status").then((r) => r.data),
    refetchInterval: 2000,
  });

  const { data: normalizations, isLoading: loadingNorm } = useQuery({
    queryKey: ["normalizations"],
    queryFn: () => client.get("/api/admin/normalizations").then((r) => r.data),
  });

  const startScrape = useMutation({
    mutationFn: () => client.post("/api/admin/scrape/start"),
    onSuccess: () => {
      notifications.show({
        title: "Scraping iniciado",
        message: "El proceso comenzó en segundo plano.",
        color: "green",
        icon: <IconCheck />,
      });
      void refetchStatus();
    },
    onError: (err: { response?: { data?: { detail?: string } } }) => {
      notifications.show({
        title: "Error",
        message: err.response?.data?.detail ?? "No se pudo iniciar el scraping.",
        color: "red",
        icon: <IconAlertCircle />,
      });
    },
  });

  const resetScrape = useMutation({
    mutationFn: () => client.post("/api/admin/scrape/reset"),
    onSuccess: () => {
      notifications.show({
        title: "Datos reseteados",
        message: "Ahora puedes iniciar el scraping desde cero.",
        color: "orange",
        icon: <IconCheck />,
      });
      void refetchStatus();
    },
    onError: (err: { response?: { data?: { detail?: string } } }) => {
      notifications.show({
        title: "Error",
        message: err.response?.data?.detail ?? "No se pudo resetear.",
        color: "red",
      });
    },
  });

  const statItems = [
    { label: "Diputados", value: stats?.diputados, icon: <IconUser size={18} />, color: "indigo" },
    { label: "Asesores", value: stats?.asesores, icon: <IconUsers size={18} />, color: "violet" },
    { label: "Registros", value: stats?.registros?.toLocaleString("es-CL"), icon: <IconDatabase size={18} />, color: "blue" },
    { label: "Meses scrapeados", value: stats?.meses_scrapeados, icon: <IconCalendar size={18} />, color: "green" },
  ];

  const isRunning = scrapeStatus?.running;
  const isDone = scrapeStatus?.completed && !isRunning;

  return (
    <Container size="xl">
      <Group justify="space-between" mb="xl">
        <Title order={2}>Administración</Title>
        <Button variant="subtle" color="red" onClick={logout}>
          Cerrar sesión
        </Button>
      </Group>

      {/* Stats */}
      <SimpleGrid cols={{ base: 2, sm: 4 }} mb="xl">
        {statItems.map((s) => (
          <Paper key={s.label} withBorder p="md" radius="md">
            <Group gap="xs" mb={4}>
              <ThemeIcon size={28} radius="xl" variant="light" color={s.color}>
                {s.icon}
              </ThemeIcon>
              <Text size="xs" c="dimmed">
                {s.label}
              </Text>
            </Group>
            {loadingStats ? (
              <Skeleton height={28} w={60} />
            ) : (
              <Title order={3}>{s.value ?? "-"}</Title>
            )}
          </Paper>
        ))}
      </SimpleGrid>

      {/* Scraper control */}
      <Card withBorder shadow="sm" radius="md" mb="xl">
        <Group justify="space-between" mb="md">
          <Title order={4}>Control de Scraping</Title>
          {isDone && (
            <Badge color="green" variant="light">
              Último scraping completado
            </Badge>
          )}
        </Group>

        {isRunning && (
          <Stack mb="md" gap="xs">
            <Text size="sm" fw={500}>
              {scrapeStatus.current}
            </Text>
            <Progress value={scrapeStatus.progress} animated size="lg" radius="md" />
            <Text size="xs" c="dimmed">
              {scrapeStatus.done} / {scrapeStatus.total} combinaciones procesadas
            </Text>
          </Stack>
        )}

        {scrapeStatus?.errors?.length > 0 && (
          <Accordion mb="md" variant="contained" radius="md">
            <Accordion.Item value="errors">
              <Accordion.Control icon={<IconAlertCircle size={16} color="red" />}>
                <Badge color="red">{scrapeStatus.errors.length} errores registrados</Badge>
              </Accordion.Control>
              <Accordion.Panel>
                <Stack gap={4}>
                  {scrapeStatus.errors.map((e: string, i: number) => (
                    <Text key={i} size="xs" c="red">
                      {e}
                    </Text>
                  ))}
                </Stack>
              </Accordion.Panel>
            </Accordion.Item>
          </Accordion>
        )}

        <Group gap="md" align="flex-start">
          <Button
            leftSection={<IconRefresh size={16} />}
            loading={isRunning || startScrape.isPending}
            disabled={isRunning}
            onClick={() => startScrape.mutate()}
            color="indigo"
          >
            {isRunning ? "Scraping en progreso..." : "Iniciar scraping completo"}
          </Button>
          <Button
            variant="light"
            color="red"
            loading={resetScrape.isPending}
            disabled={isRunning}
            onClick={() => {
              if (confirm("¿Resetear todos los datos y el log de scraping? Esto borra todo lo scrapeado.")) {
                resetScrape.mutate();
              }
            }}
          >
            Resetear todo y re-scrapear
          </Button>
          <Text size="xs" c="dimmed" maw={300}>
            Scrapea todos los meses desde Enero 2018 hasta hoy.
            Los meses ya procesados se omiten automáticamente.
            Usa "Resetear" si necesitas volver a scrapearlo todo desde cero.
          </Text>
        </Group>
      </Card>

      {/* Normalization review */}
      <Card withBorder shadow="sm" radius="md">
        <Title order={4} mb="xs">
          Revisión de Normalización de Nombres
        </Title>
        <Text size="sm" c="dimmed" mb="md">
          Aquí puedes ver cómo el sistema agrupó distintas grafías del mismo nombre.
        </Text>

        {loadingNorm ? (
          <Stack>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} height={40} />
            ))}
          </Stack>
        ) : (
          <Tabs defaultValue="diputados">
            <Tabs.List mb="md">
              <Tabs.Tab value="diputados" leftSection={<IconUser size={14} />}>
                Diputados ({normalizations?.diputados?.length ?? 0})
              </Tabs.Tab>
              <Tabs.Tab value="asesores" leftSection={<IconUsers size={14} />}>
                Asesores ({normalizations?.asesores?.length ?? 0})
              </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="diputados">
              <NormalizationTable data={normalizations?.diputados ?? []} />
            </Tabs.Panel>
            <Tabs.Panel value="asesores">
              <NormalizationTable data={normalizations?.asesores ?? []} />
            </Tabs.Panel>
          </Tabs>
        )}
      </Card>
    </Container>
  );
}

// ---------------------------------------------------------------------------
// Route component
// ---------------------------------------------------------------------------
export default function Admin() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <AdminPanel /> : <LoginForm />;
}
