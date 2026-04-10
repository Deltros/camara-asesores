import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Container,
  Title,
  TextInput,
  Stack,
  Text,
  Group,
  Pagination,
  Center,
  Skeleton,
  UnstyledButton,
  ThemeIcon,
  Paper,
  Badge,
} from "@mantine/core";
import { IconSearch, IconUser, IconChevronRight, IconX } from "@tabler/icons-react";
import client from "../api/client";

const PAGE_SIZE = 20;

const capWords = (s: string) =>
  s.split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export default function DiputadosList() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const { data: diputados = [], isLoading } = useQuery({
    queryKey: ["diputados"],
    queryFn: () => client.get("/api/diputados/").then((r) => r.data),
  });

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return diputados;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return diputados.filter((d: any) =>
      d.nombre_normalizado.includes(q) ||
      (d.distrito || "").toLowerCase().includes(q) ||
      (d.variantes || []).some((v: string) => v.toLowerCase().includes(q))
    );
  }, [diputados, search]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const paginated: any[] = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const handleSearch = (val: string) => {
    setSearch(val);
    setPage(1);
  };

  return (
    <Container size="md">
      <Stack gap="lg">
        <div>
          <Title order={2} mb={4}>Diputados</Title>
          <Text c="dimmed" size="sm">
            {isLoading ? "Cargando..." : `${diputados.length} diputados registrados`}
          </Text>
        </div>

        <TextInput
          placeholder="Buscar por nombre o distrito..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          size="md"
          rightSection={
            search ? (
              <UnstyledButton onClick={() => handleSearch("")}>
                <IconX size={14} color="gray" />
              </UnstyledButton>
            ) : null
          }
        />

        {search && (
          <Text size="sm" c="dimmed">
            {filtered.length} resultado{filtered.length !== 1 ? "s" : ""} para &quot;{search}&quot;
          </Text>
        )}

        {isLoading ? (
          <Stack gap="xs">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} height={64} radius="md" />
            ))}
          </Stack>
        ) : paginated.length === 0 ? (
          <Center py="xl">
            <Text c="dimmed">Sin resultados para tu búsqueda.</Text>
          </Center>
        ) : (
          <Stack gap="xs">
            {paginated.map((d) => (
              <UnstyledButton key={d.id} onClick={() => navigate(`/diputado/${d.id}`)}>
                <Paper withBorder p="sm" radius="md"
                  style={{ transition: "box-shadow 0.15s", cursor: "pointer" }}
                  onMouseEnter={(e) => (e.currentTarget.style.boxShadow = "var(--mantine-shadow-sm)")}
                  onMouseLeave={(e) => (e.currentTarget.style.boxShadow = "none")}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
                      <ThemeIcon size={36} radius="xl" variant="light" color="indigo" style={{ flexShrink: 0 }}>
                        <IconUser size={18} />
                      </ThemeIcon>
                      <Stack gap={2} style={{ minWidth: 0 }}>
                        <Text fw={600} lineClamp={1}>
                          {capWords(d.nombre_normalizado)}
                        </Text>
                        <Group gap="xs">
                          {d.distrito && (
                            <Badge size="xs" variant="light" color="gray">
                              {d.distrito}
                            </Badge>
                          )}
                          {(d.variantes || []).length > 1 && (
                            <Text size="xs" c="dimmed">
                              {(d.variantes || []).length} variantes de nombre
                            </Text>
                          )}
                        </Group>
                      </Stack>
                    </Group>
                    <IconChevronRight size={16} color="gray" style={{ flexShrink: 0 }} />
                  </Group>
                </Paper>
              </UnstyledButton>
            ))}
          </Stack>
        )}

        {totalPages > 1 && (
          <Center>
            <Pagination value={page} onChange={setPage} total={totalPages} siblings={1} />
          </Center>
        )}
      </Stack>
    </Container>
  );
}
