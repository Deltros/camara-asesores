import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import {
  Container,
  Grid,
  Card,
  Title,
  Text,
  Select,
  Group,
  Table,
  Badge,
  Paper,
  Stack,
  Skeleton,
  Alert,
} from "@mantine/core";
import type { ReactNode } from "react";
import {
  IconSearch,
  IconTrophy,
  IconUsers,
  IconAlertCircle,
  IconBuildingBank,
  IconTrendingUp,
} from "@tabler/icons-react";
import client from "../api/client";

const YEARS = ["Todos", "2018", "2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026"];

const formatCLP = (value: number | null) => {
  if (!value) return "-";
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
};

const capWords = (s: string) =>
  s.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

const MEDAL_COLORS = ["yellow", "gray", "orange"];

function RankingTable({
  title,
  icon,
  data,
  cols,
  onRowClick,
  loading,
}: {
  title: string;
  icon: React.ReactNode;
  data: Record<string, unknown>[];
  cols: { key: string; label: string; format?: (v: unknown, row: Record<string, unknown>) => string | ReactNode }[];
  onRowClick: (row: Record<string, unknown>) => void;
  loading: boolean;
}) {
  return (
    <Card withBorder shadow="sm" radius="md" h="100%">
      <Group mb="md" gap="xs">
        {icon}
        <Title order={4}>{title}</Title>
      </Group>
      {loading ? (
        <Stack gap="xs">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} height={36} radius="sm" />
          ))}
        </Stack>
      ) : (
        <Table highlightOnHover striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th w={40}>#</Table.Th>
              {cols.map((c) => (
                <Table.Th key={c.key}>{c.label}</Table.Th>
              ))}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data.length === 0 && (
              <Table.Tr>
                <Table.Td colSpan={cols.length + 1} ta="center" c="dimmed" py="lg">
                  Sin datos. Ejecuta el scraper desde Admin.
                </Table.Td>
              </Table.Tr>
            )}
            {data.map((row, i) => (
              <Table.Tr
                key={String(row.id)}
                style={{ cursor: "pointer" }}
                onClick={() => onRowClick(row)}
              >
                <Table.Td>
                  <Badge
                    color={MEDAL_COLORS[i] ?? "blue"}
                    variant={i < 3 ? "filled" : "light"}
                    size="sm"
                  >
                    {i + 1}
                  </Badge>
                </Table.Td>
                {cols.map((c) => (
                  <Table.Td key={c.key}>
                    {c.format
                      ? c.format(row[c.key], row)
                      : typeof row[c.key] === "string"
                      ? capWords(row[c.key] as string)
                      : String(row[c.key] ?? "-")}
                  </Table.Td>
                ))}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Card>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [selectedYear, setSelectedYear] = useState("Todos");

  const yearParam = selectedYear !== "Todos" ? `?anio=${selectedYear}` : "";

  const { data: diputados = [], isError: diputadosError } = useQuery({
    queryKey: ["diputados"],
    queryFn: () => client.get("/api/diputados/").then((r) => r.data),
  });

  const { data: rankingAsesores = [], isLoading: loadingAsesores } = useQuery({
    queryKey: ["ranking-asesores", selectedYear],
    queryFn: () =>
      client.get(`/api/dashboard/ranking-asesores${yearParam}`).then((r) => r.data),
  });

  const { data: rankingDiputados = [], isLoading: loadingDiputados } = useQuery({
    queryKey: ["ranking-diputados", selectedYear],
    queryFn: () =>
      client.get(`/api/dashboard/ranking-diputados${yearParam}`).then((r) => r.data),
  });

  const { data: rankingAumento = [], isLoading: loadingAumento } = useQuery({
    queryKey: ["ranking-aumento"],
    queryFn: () => client.get("/api/dashboard/ranking-aumento").then((r) => r.data),
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const diputadoOptions = (diputados as any[]).map((d) => ({
    value: String(d.id),
    label: capWords(d.nombre_normalizado),
  }));

  return (
    <Container size="xl">
      {/* Hero */}
      <Paper
        withBorder
        p={{ base: "lg", sm: "xl" }}
        mb="xl"
        radius="lg"
        style={{
          background: "linear-gradient(135deg, #4c6ef5 0%, #7048e8 100%)",
        }}
      >
        <Stack align="center" gap="md">
          <Group gap="sm">
            <IconBuildingBank size={32} color="white" />
            <Title order={1} c="white" ta="center" fz={{ base: "xl", sm: "2rem" }}>
              Asesores Cámara de Diputados
            </Title>
          </Group>
          <Text c="white" opacity={0.9} ta="center" size="md">
            Transparencia en los sueldos del personal de apoyo parlamentario · Chile 2018–2026
          </Text>
          {diputadosError ? (
            <Alert icon={<IconAlertCircle />} color="red" w={{ base: "100%", sm: 460 }}>
              No se puede conectar con el servidor. ¿Está corriendo el backend?
            </Alert>
          ) : (
            <Select
              placeholder="Buscar y seleccionar un diputado..."
              data={diputadoOptions}
              searchable
              clearable
              size="md"
              w={{ base: "100%", sm: 460 }}
              leftSection={<IconSearch size={18} />}
              onChange={(value) => value && navigate(`/diputado/${value}`)}
              nothingFoundMessage="Sin resultados"
            />
          )}
        </Stack>
      </Paper>

      {/* Year filter */}
      <Group justify="flex-end" mb="md">
        <Select
          label="Filtrar rankings por año"
          data={YEARS}
          value={selectedYear}
          onChange={(v) => setSelectedYear(v ?? "Todos")}
          w={180}
        />
      </Group>

      {/* Rankings */}
      <Grid>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <RankingTable
            title="Top Asesores Mejor Pagados"
            icon={<IconTrophy size={20} color="var(--mantine-color-yellow-6)" />}
            data={rankingAsesores}
            loading={loadingAsesores}
            cols={[
              { key: "nombre", label: "Asesor" },
              { key: "sueldo_max", label: "Sueldo Máx.", format: (v) => formatCLP(v as number) },
              {
                key: "sueldo_promedio",
                label: "Promedio",
                format: (v) => formatCLP(v as number),
              },
            ]}
            onRowClick={(row) => navigate(`/asesor/${row.id}`)}
          />
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <RankingTable
            title="Diputados por Gasto Total"
            icon={<IconUsers size={20} color="var(--mantine-color-indigo-6)" />}
            data={rankingDiputados}
            loading={loadingDiputados}
            cols={[
              { key: "nombre", label: "Diputado" },
              { key: "gasto_total", label: "Gasto Total", format: (v) => formatCLP(v as number) },
              { key: "total_asesores", label: "Asesores" },
            ]}
            onRowClick={(row) => navigate(`/diputado/${row.id}`)}
          />
        </Grid.Col>
        <Grid.Col span={12}>
          <RankingTable
            title="Mayor Aumento de Sueldo (% acumulado)"
            icon={<IconTrendingUp size={20} color="var(--mantine-color-green-6)" />}
            data={rankingAumento}
            loading={loadingAumento}
            cols={[
              { key: "nombre", label: "Asesor" },
              {
                key: "aumento_pct",
                label: "Aumento %",
                format: (v) => {
                  const n = v as number;
                  return (
                    <Text component="span" fw={700} c="green">
                      +{n.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%
                    </Text>
                  ) as unknown as string;
                },
              },
              { key: "sueldo_inicial", label: "Sueldo inicial", format: (v) => formatCLP(v as number) },
              { key: "sueldo_final", label: "Sueldo final", format: (v) => formatCLP(v as number) },
              {
                key: "periodo_inicial",
                label: "Período",
                format: (_v, row) =>
                  `${(row as Record<string, unknown>).periodo_inicial} → ${(row as Record<string, unknown>).periodo_final}`,
              },
            ]}
            onRowClick={(row) => navigate(`/asesor/${row.id}`)}
          />
        </Grid.Col>
      </Grid>
    </Container>
  );
}
