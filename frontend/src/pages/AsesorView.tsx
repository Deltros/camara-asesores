import { useParams, useSearchParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Container,
  Title,
  Text,
  Card,
  Group,
  Badge,
  Breadcrumbs,
  Anchor,
  Table,
  Skeleton,
  Alert,
  SimpleGrid,
  Paper,
  ThemeIcon,
  Stack,
} from "@mantine/core";
import { LineChart } from "@mantine/charts";
import {
  IconAlertCircle,
  IconTrendingUp,
  IconCoin,
  IconCalendar,
  IconChartLine,
} from "@tabler/icons-react";
import client from "../api/client";

const formatCLP = (value: number | null | undefined) => {
  if (!value) return "-";
  return new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(value);
};

const capWords = (s: string) =>
  s.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export default function AsesorView() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const diputadoId = searchParams.get("diputado");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["asesor-historial", id, diputadoId],
    queryFn: () => {
      const qs = diputadoId ? `?diputado_id=${diputadoId}` : "";
      return client.get(`/api/asesores/${id}/historial${qs}`).then((r) => r.data);
    },
    enabled: !!id,
  });

  // Fetch diputado name for breadcrumb
  const { data: diputadoData } = useQuery({
    queryKey: ["diputado-asesores", diputadoId],
    queryFn: () =>
      client.get(`/api/diputados/${diputadoId}/asesores`).then((r) => r.data),
    enabled: !!diputadoId,
  });

  if (isLoading) {
    return (
      <Container size="xl">
        <Skeleton height={24} w={300} mb="xs" />
        <Skeleton height={40} w={250} mb="xl" />
        <Skeleton height={300} mb="xl" />
        <Skeleton height={200} />
      </Container>
    );
  }

  if (isError || !data) {
    return (
      <Container>
        <Alert icon={<IconAlertCircle />} color="red" mt="xl">
          No se pudo cargar la información del asesor.
        </Alert>
      </Container>
    );
  }

  const { asesor, historial } = data;
  const sueldos = historial.map((h: { sueldo: number }) => h.sueldo).filter(Boolean) as number[];
  const minSueldo = sueldos.length ? Math.min(...sueldos) : 0;
  const maxSueldo = sueldos.length ? Math.max(...sueldos) : 0;
  const avgSueldo = sueldos.length ? Math.round(sueldos.reduce((a: number, b: number) => a + b, 0) / sueldos.length) : 0;

  const chartData = historial
    .filter((h: { sueldo: number }) => h.sueldo)
    .map((h: { periodo: string; sueldo: number }) => ({
      periodo: h.periodo,
      Sueldo: h.sueldo,
    }));

  const diputadoNombre = diputadoData?.diputado?.nombre
    ? capWords(diputadoData.diputado.nombre)
    : "Diputado";

  return (
    <Container size="xl">
      {/* Breadcrumbs */}
      <Breadcrumbs mb="md" separator="›">
        <Anchor component={Link} to="/" c="dimmed">
          Inicio
        </Anchor>
        {diputadoId && (
          <Anchor component={Link} to={`/diputado/${diputadoId}`} c="dimmed">
            {diputadoNombre}
          </Anchor>
        )}
        <Text>{capWords(asesor.nombre)}</Text>
      </Breadcrumbs>

      {/* Header */}
      <Stack mb="xl" gap="xs">
        <Title order={2}>{capWords(asesor.nombre)}</Title>
        {asesor.variantes?.length > 1 && (
          <Text size="xs" c="dimmed">
            También registrado como: {asesor.variantes.join(" · ")}
          </Text>
        )}
      </Stack>

      {/* Stats */}
      <SimpleGrid cols={{ base: 2, sm: 4 }} mb="xl">
        {[
          {
            label: "Sueldo mínimo",
            value: formatCLP(minSueldo),
            icon: <IconCoin size={18} />,
            color: "orange",
          },
          {
            label: "Sueldo máximo",
            value: formatCLP(maxSueldo),
            icon: <IconTrendingUp size={18} />,
            color: "green",
          },
          {
            label: "Promedio",
            value: formatCLP(avgSueldo),
            icon: <IconChartLine size={18} />,
            color: "blue",
          },
          {
            label: "Meses registrados",
            value: String(historial.length),
            icon: <IconCalendar size={18} />,
            color: "violet",
          },
        ].map((s) => (
          <Paper key={s.label} withBorder p="md" radius="md">
            <Group gap="xs" mb={4}>
              <ThemeIcon size={28} radius="xl" variant="light" color={s.color}>
                {s.icon}
              </ThemeIcon>
              <Text size="xs" c="dimmed">
                {s.label}
              </Text>
            </Group>
            <Text fw={700} size="lg" c={s.color}>
              {s.value}
            </Text>
          </Paper>
        ))}
      </SimpleGrid>

      {/* Chart */}
      <Card withBorder shadow="sm" radius="md" mb="xl">
        <Title order={4} mb="lg">
          Evolución del Sueldo en el Tiempo
        </Title>
        {chartData.length === 0 ? (
          <Text c="dimmed" ta="center" py="xl">
            Sin datos de sueldo disponibles.
          </Text>
        ) : (
          <LineChart
            h={300}
            data={chartData}
            dataKey="periodo"
            series={[{ name: "Sueldo", color: "indigo.6" }]}
            curveType="monotone"
            tickLine="y"
            gridAxis="y"
            withTooltip
            withDots={chartData.length < 40}
            tooltipAnimationDuration={150}
            valueFormatter={(v) => formatCLP(v as number)}
            xAxisProps={{
              interval: Math.floor(chartData.length / 8),
              tick: { fontSize: 11 },
            }}
            yAxisProps={{
              tickFormatter: (v: number) =>
                new Intl.NumberFormat("es-CL", {
                  notation: "compact",
                  currency: "CLP",
                  style: "currency",
                  maximumFractionDigits: 0,
                }).format(v),
            }}
          />
        )}
      </Card>

      {/* Detail table */}
      <Card withBorder shadow="sm" radius="md">
        <Title order={4} mb="md">
          Detalle por Mes
        </Title>
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Período</Table.Th>
              <Table.Th>Sueldo</Table.Th>
              <Table.Th>Cargo</Table.Th>
              {!diputadoId && <Table.Th>Diputado</Table.Th>}
              <Table.Th>Contrato</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
            {historial.map((h: any, i: number) => (
              <Table.Tr key={i}>
                <Table.Td>
                  <Badge variant="light" color="gray" size="sm">
                    {h.periodo}
                  </Badge>
                </Table.Td>
                <Table.Td fw={600} c="green">
                  {formatCLP(h.sueldo)}
                </Table.Td>
                <Table.Td c="dimmed">
                  {h.cargo || "-"}
                </Table.Td>
                {!diputadoId && (
                  <Table.Td>
                    <Anchor
                      component={Link}
                      to={`/diputado/${h.diputado_id}`}
                      size="sm"
                    >
                      {h.diputado ? capWords(h.diputado) : "-"}
                    </Anchor>
                  </Table.Td>
                )}
                <Table.Td>{h.tipo_contrato || "-"}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Card>
    </Container>
  );
}
