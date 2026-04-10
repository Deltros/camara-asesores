import { Group, Text, ActionIcon, Container, Drawer, Stack, NavLink } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { useNavigate } from "react-router-dom";
import {
  IconMenu2,
  IconBuildingBank,
  IconHome,
  IconUser,
  IconUsers,
  IconShield,
} from "@tabler/icons-react";

export default function Navbar() {
  const navigate = useNavigate();
  const [opened, { open, close }] = useDisclosure(false);

  const go = (path: string) => {
    navigate(path);
    close();
  };

  return (
    <>
      <Container h="100%" fluid px="md">
        <Group h="100%" justify="space-between">
          <ActionIcon variant="subtle" size="lg" onClick={open} aria-label="Menú">
            <IconMenu2 size={22} />
          </ActionIcon>

          <Group
            gap="xs"
            style={{
              cursor: "pointer",
              position: "absolute",
              left: "50%",
              transform: "translateX(-50%)",
            }}
            onClick={() => navigate("/")}
          >
            <IconBuildingBank size={22} color="var(--mantine-color-indigo-6)" />
            <Text fw={700} size="md" visibleFrom="xs">
              Asesores Cámara
            </Text>
          </Group>

          <div style={{ width: 38 }} />
        </Group>
      </Container>

      <Drawer opened={opened} onClose={close} title="Menú" size="xs">
        <Stack gap={4}>
          <NavLink
            label="Inicio"
            leftSection={<IconHome size={18} />}
            onClick={() => go("/")}
            styles={{ root: { borderRadius: 8 } }}
          />
          <NavLink
            label="Diputados"
            leftSection={<IconUser size={18} />}
            onClick={() => go("/diputados")}
            styles={{ root: { borderRadius: 8 } }}
          />
          <NavLink
            label="Asesores"
            leftSection={<IconUsers size={18} />}
            onClick={() => go("/asesores")}
            styles={{ root: { borderRadius: 8 } }}
          />
          <NavLink
            label="Admin"
            leftSection={<IconShield size={18} />}
            onClick={() => go("/admin")}
            styles={{ root: { borderRadius: 8 } }}
          />
        </Stack>
      </Drawer>
    </>
  );
}
