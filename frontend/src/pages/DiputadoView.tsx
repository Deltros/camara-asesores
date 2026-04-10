import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Container,
  Title,
  Text,
  Grid,
  Card,
  Group,
  Badge,
  Breadcrumbs,
  Anchor,
  Stack,
  Skeleton,
  Alert,
  ThemeIcon,
  Paper,
} from "@mantine/core";
import { IconAlertCircle, IconUser, IconCalendar, IconCoin, IconTrendingUp, IconTrendingDown } from "@tabler/icons-react";
import client from "../api/client";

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

export default function DiputadoView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["diputado-asesores", id],
    queryFn: () => client.get(`/api/diputados/${id}/asesores`).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <Container size="xl">
        <Skeleton height={24} w={200} mb="xs" />
        <Skeleton height={40} w={300} mb="xl" />
        <Grid>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Grid.Col key={i} span={{ base: 12, sm: 6, md: 4 }}>
              <Skeleton height={180} radius="md" />
            </Grid.Col>
          ))}
        </Grid>
      </Container>
    );
  }

  if (isError || !data) {
    return (
      <Container>
        <Alert icon={<IconAlertCircle />} color="red" mt="xl">
          No se pudo cargar la información del diputado.
        </Alert>
      </Container>
    );
  }

  const { diputado, asesores } = data;

  return (
    <Container size="xl">
      <Breadcrumbs mb="md" separator="›">
        <Anchor component={Link} to="/" c="dimmed">
          Inicio
        </Anchor>
        <Text>{capWords(diputado.nombre)}</Text>
      </Breadcrumbs>

      {/* Header */}
      <Paper withBorder p="lg" radius="md" mb="xl" bg="var(--mantine-color-indigo-0)">
        <Group gap="md" align="flex-start">
          <ThemeIcon size={48} radius="xl" variant="light" color="indigo">
            <IconUser size={24} />
          </ThemeIcon>
          <div>
            <Title order={2}>{capWords(diputado.nombre)}</Title>
            {diputado.distrito && (
              <Text c="dimmed" size="sm">
                {diputado.distrito}
              </Text>
            )}
            <Group gap="xs" mt="xs">
              <Badge color="indigo" variant="light">
                {asesores.length} asesor{asesores.length !== 1 ? "es" : ""}
              </Badge>
            </Group>
            {diputado.variantes?.length > 1 && (
              <Text size="xs" c="dimmed" mt="xs">
                También registrado como:{" "}
                {diputado.variantes
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  .filter((v: any) => v !== diputado.nombre)
                  .join(", ")}
              </Text>
            )}
          </div>
        </Group>
      </Paper>

      {/* Asesores grid */}
      {asesores.length === 0 ? (
        <Text ta="center" c="dimmed" mt="xl">
          No hay asesores registrados para este diputado.
        </Text>
      ) : (
        <Grid>
          {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
          {asesores.map((asesor: any) => (
            <Grid.Col key={asesor.id} span={{ base: 12, sm: 6, md: 4 }}>
              <Card
                withBorder
                shadow="sm"
                radius="md"
                p="md"
                style={{ cursor: "pointer" }}
                onClick={() => navigate(`/asesor/${asesor.id}?diputado=${id}`)}
                styles={{
                  root: {
                    transition: "transform 0.15s ease, box-shadow 0.15s ease",
                    "&:hover": {
                      transform: "translateY(-2px)",
                      boxShadow: "var(--mantine-shadow-md)",
                    },
                  },
                }}
              >
                <Group gap="xs" mb="xs" wrap="nowrap">
                  <ThemeIcon size={28} radius="xl" variant="light" color="violet" flex="0 0 auto">
                    <IconUser size={14} />
                  </ThemeIcon>
                  <Text fw={600} size="sm" lineClamp={2}>
                    {capWords(asesor.nombre)}
                  </Text>
                </Group>

                {asesor.cargo && (
                  <Badge variant="light" color="gray" size="sm" mb="sm">
                    {asesor.cargo}
                  </Badge>
                )}

                <Stack gap={6}>
                  <Group justify="space-between" wrap="nowrap">
                    <Group gap={4}>
                      <IconCoin size={14} color="var(--mantine-color-green-6)" />
                      <Text size="xs" c="dimmed">
                        Sueldo máx.
                      </Text>
                    </Group>
                    <Text size="sm" fw={700} c="green">
                      {formatCLP(asesor.sueldo_max)}
                    </Text>
                  </Group>

                  {asesor.aumento_pct !== null && asesor.aumento_pct !== undefined && (
                    <Group justify="space-between" wrap="nowrap">
                      <Group gap={4}>
                        {asesor.aumento_pct >= 0
                          ? <IconTrendingUp size={14} color="var(--mantine-color-teal-6)" />
                          : <IconTrendingDown size={14} color="var(--mantine-color-red-6)" />}
                        <Text size="xs" c="dimmed">
                          Variación sueldo
                        </Text>
                      </Group>
                      <Text
                        size="xs"
                        fw={700}
                        c={asesor.aumento_pct >= 0 ? "teal" : "red"}
                      >
                        {asesor.aumento_pct >= 0 ? "+" : ""}
                        {asesor.aumento_pct.toLocaleString("es-CL", { maximumFractionDigits: 1 })}%
                      </Text>
                    </Group>
                  )}

                  <Group justify="space-between" wrap="nowrap">
                    <Group gap={4}>
                      <IconCalendar size={14} color="var(--mantine-color-blue-6)" />
                      <Text size="xs" c="dimmed">
                        Período
                      </Text>
                    </Group>
                    <Text size="xs">
                      {asesor.primer_registro} – {asesor.ultimo_registro}
                    </Text>
                  </Group>

                  <Group justify="space-between">
                    <Text size="xs" c="dimmed">
                      Registros
                    </Text>
                    <Text size="xs">{asesor.total_registros} mes{asesor.total_registros !== 1 ? "es" : ""}</Text>
                  </Group>
                </Stack>
              </Card>
            </Grid.Col>
          ))}
        </Grid>
      )}
    </Container>
  );
}
