import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Drawer,
  TextInput,
  SegmentedControl,
  Stack,
  Text,
  Group,
  Badge,
  Pagination,
  Center,
  Skeleton,
  UnstyledButton,
  Divider,
  Button,
  ThemeIcon,
  Box,
} from "@mantine/core";
import {
  IconSearch,
  IconUser,
  IconUsers,
  IconShield,
  IconChevronRight,
  IconX,
} from "@tabler/icons-react";
import client from "../api/client";

const PAGE_SIZE = 15;

const capWords = (s: string) =>
  s.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

const formatCLP = (v: number | null) =>
  v
    ? new Intl.NumberFormat("es-CL", {
        style: "currency",
        currency: "CLP",
        maximumFractionDigits: 0,
        notation: "compact",
      }).format(v)
    : "-";

// ---------------------------------------------------------------------------
// Row components
// ---------------------------------------------------------------------------
function DiputadoRow({
  item,
  onClick,
}: {
  item: { id: number; nombre_normalizado: string; distrito: string | null };
  onClick: () => void;
}) {
  return (
    <UnstyledButton
      onClick={onClick}
      w="100%"
      px="sm"
      py={10}
      style={(theme) => ({
        borderRadius: theme.radius.sm,
        "&:hover": { background: theme.colors.gray[0] },
      })}
    >
      <Group justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
          <ThemeIcon size={28} radius="xl" variant="light" color="indigo" flex="0 0 auto">
            <IconUser size={14} />
          </ThemeIcon>
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text size="sm" fw={500} lineClamp={1}>
              {capWords(item.nombre_normalizado)}
            </Text>
            {item.distrito && (
              <Text size="xs" c="dimmed" lineClamp={1}>
                {item.distrito}
              </Text>
            )}
          </Stack>
        </Group>
        <IconChevronRight size={14} color="gray" style={{ flexShrink: 0 }} />
      </Group>
    </UnstyledButton>
  );
}

function AsesorRow({
  item,
  onClick,
}: {
  item: {
    id: number;
    nombre_normalizado: string;
    total_registros: number;
    sueldo_max: number | null;
  };
  onClick: () => void;
}) {
  return (
    <UnstyledButton
      onClick={onClick}
      w="100%"
      px="sm"
      py={10}
      style={(theme) => ({
        borderRadius: theme.radius.sm,
        "&:hover": { background: theme.colors.gray[0] },
      })}
    >
      <Group justify="space-between" wrap="nowrap">
        <Group gap="xs" wrap="nowrap" style={{ flex: 1, minWidth: 0 }}>
          <ThemeIcon size={28} radius="xl" variant="light" color="violet" flex="0 0 auto">
            <IconUsers size={14} />
          </ThemeIcon>
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text size="sm" fw={500} lineClamp={1}>
              {capWords(item.nombre_normalizado)}
            </Text>
            <Group gap={6}>
              <Text size="xs" c="dimmed">
                {item.total_registros} mes{item.total_registros !== 1 ? "es" : ""}
              </Text>
              {item.sueldo_max && (
                <>
                  <Text size="xs" c="dimmed">·</Text>
                  <Text size="xs" c="green" fw={500}>
                    máx. {formatCLP(item.sueldo_max)}
                  </Text>
                </>
              )}
            </Group>
          </Stack>
        </Group>
        <IconChevronRight size={14} color="gray" style={{ flexShrink: 0 }} />
      </Group>
    </UnstyledButton>
  );
}

// ---------------------------------------------------------------------------
// Main drawer
// ---------------------------------------------------------------------------
interface SearchDrawerProps {
  opened: boolean;
  onClose: () => void;
}

export default function SearchDrawer({ opened, onClose }: SearchDrawerProps) {
  const navigate = useNavigate();
  const [section, setSection] = useState<string>("diputados");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data: diputados = [], isLoading: loadingDip } = useQuery({
    queryKey: ["diputados"],
    queryFn: () => client.get("/api/diputados/").then((r) => r.data),
    enabled: opened,
  });

  const { data: asesores = [], isLoading: loadingAs } = useQuery({
    queryKey: ["asesores-list"],
    queryFn: () => client.get("/api/asesores/").then((r) => r.data),
    enabled: opened && section === "asesores",
  });

  // Reset page when search or section changes
  const handleSearch = (val: string) => {
    setSearch(val);
    setPage(1);
  };
  const handleSection = (val: string) => {
    setSection(val);
    setSearch("");
    setPage(1);
  };

  // Filter logic
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filtered = useMemo<any[]>(() => {
    const q = search.toLowerCase().trim();
    if (section === "diputados") {
      if (!q) return diputados;
      return diputados.filter(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (d: any) =>
          d.nombre_normalizado.includes(q) ||
          (d.distrito || "").toLowerCase().includes(q) ||
          (d.variantes || []).some((v: string) => v.toLowerCase().includes(q))
      );
    }
    if (section === "asesores") {
      if (!q) return asesores;
      return asesores.filter(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (a: any) =>
          a.nombre.includes(q) ||
          (a.nombre_normalizado || "").includes(q)
      );
    }
    return [];
  }, [section, search, diputados, asesores]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const goTo = (path: string) => {
    navigate(path);
    onClose();
  };

  const isLoading = section === "diputados" ? loadingDip : loadingAs;

  return (
    <Drawer
      opened={opened}
      onClose={onClose}
      position="left"
      size={380}
      withCloseButton={false}
      padding={0}
      styles={{ body: { height: "100%", display: "flex", flexDirection: "column", padding: 0 } }}
    >
      {/* Header */}
      <Box px="md" pt="md" pb="sm">
        <Group justify="space-between" mb="md">
          <Text fw={700} size="lg">Explorar</Text>
          <UnstyledButton onClick={onClose} p={4}>
            <IconX size={18} color="gray" />
          </UnstyledButton>
        </Group>

        <SegmentedControl
          fullWidth
          value={section}
          onChange={handleSection}
          data={[
            { value: "diputados", label: "Diputados" },
            { value: "asesores", label: "Asesores" },
            { value: "admin", label: "Admin" },
          ]}
          mb="sm"
        />

        {section !== "admin" && (
          <TextInput
            placeholder={
              section === "diputados"
                ? "Buscar diputado..."
                : "Buscar asesor..."
            }
            leftSection={<IconSearch size={16} />}
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            rightSection={
              search ? (
                <UnstyledButton onClick={() => handleSearch("")}>
                  <IconX size={14} color="gray" />
                </UnstyledButton>
              ) : null
            }
          />
        )}
      </Box>

      <Divider />

      {/* Content */}
      <Box style={{ flex: 1, overflowY: "auto" }} px="xs" py="xs">
        {/* Admin section */}
        {section === "admin" && (
          <Stack p="md" gap="md">
            <Text size="sm" c="dimmed">
              Accede al panel de administración para gestionar el scraping y revisar normalizaciones de nombres.
            </Text>
            <Button
              leftSection={<IconShield size={16} />}
              onClick={() => goTo("/admin")}
              fullWidth
              variant="light"
              color="indigo"
            >
              Ir al panel de Admin
            </Button>
          </Stack>
        )}

        {/* Loading skeletons */}
        {section !== "admin" && isLoading && (
          <Stack gap={2} px="xs">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} height={52} radius="sm" />
            ))}
          </Stack>
        )}

        {/* Empty state */}
        {section !== "admin" && !isLoading && filtered.length === 0 && (
          <Center py="xl">
            <Stack align="center" gap="xs">
              <IconSearch size={32} color="gray" />
              <Text c="dimmed" size="sm">
                {search ? "Sin resultados para tu búsqueda" : "Sin datos disponibles"}
              </Text>
            </Stack>
          </Center>
        )}

        {/* Results */}
        {section !== "admin" && !isLoading && paginated.length > 0 && (
          <>
            <Text size="xs" c="dimmed" px="sm" mb={4}>
              {filtered.length} resultado{filtered.length !== 1 ? "s" : ""}
              {search && ` para "${search}"`}
            </Text>

            <Stack gap={2}>
              {section === "diputados" &&
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                paginated.map((item: any) => (
                  <DiputadoRow
                    key={item.id}
                    item={item}
                    onClick={() => goTo(`/diputado/${item.id}`)}
                  />
                ))}

              {section === "asesores" &&
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                paginated.map((item: any) => (
                  <AsesorRow
                    key={item.id}
                    item={item}
                    onClick={() => goTo(`/asesor/${item.id}`)}
                  />
                ))}
            </Stack>
          </>
        )}
      </Box>

      {/* Pagination */}
      {section !== "admin" && totalPages > 1 && (
        <>
          <Divider />
          <Center py="sm">
            <Pagination
              value={page}
              onChange={setPage}
              total={totalPages}
              size="sm"
              siblings={1}
              boundaries={1}
            />
          </Center>
        </>
      )}
    </Drawer>
  );
}
