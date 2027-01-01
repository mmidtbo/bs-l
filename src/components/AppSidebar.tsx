import * as React from "react";

import { NavMain, type NavItem } from "@/components/navbar/nav-main";
import { NavUser } from "@/components/navbar/nav-user";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  Recycle,
  Scale,
  Coins,
  Warehouse,
  Truck,
  Users,
  UserPlus,
  TruckIcon,
  History,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

const groups: { label: string; items: NavItem[] }[] = [
  {
    label: "Data Master",
    items: [
      {
        title: "Jenis Sampah",
        url: "/jenis-sampah",
        icon: Recycle,
        roles: ["admin", "petugas_bsu", "petugas_bsi"],
      },
      {
        title: "Harga Sampah",
        url: "/harga-sampah",
        icon: Coins,
        roles: ["admin", "petugas_bsu", "petugas_bsi"],
      },
      {
        title: "Bank Sampah",
        url: "/bank-sampah",
        icon: Warehouse,
        roles: ["admin", "petugas_bsu", "petugas_bsi"],
      },
      {
        title: "Warga",
        url: "/warga",
        icon: Users,
        roles: ["admin", "petugas_bsu"],
      },
      {
        title: "Pengepul",
        url: "/pengepul",
        icon: TruckIcon,
        roles: ["admin", "petugas_bsi"],
      },
      {
        title: "Petugas",
        url: "/petugas",
        icon: UserPlus,
        roles: ["admin"],
        superUserOnly: true,
      },
    ],
  },
  {
    label: "Transaksi Sampah",
    items: [
      {
        title: "Setor Warga ke BSU",
        url: "/penimbangan",
        icon: Scale,
        roles: ["admin", "petugas_bsu"],
      },
      {
        title: "Setor BSU ke BSI",
        url: "/penjualan-induk",
        icon: Truck,
        roles: ["admin", "petugas_bsu"],
      },
      {
        title: "Jual BSI ke Pengepul",
        url: "/penjualan-pengepul",
        icon: TruckIcon,
        roles: ["admin", "petugas_bsi"],
      },
    ],
  },
  {
    label: "Rekapitulasi",
    items: [
      {
        title: "Rekap Warga",
        url: "/rekap-warga",
        icon: Users,
        roles: ["admin", "petugas_bsu"],
      },
      {
        title: "Riwayat Transaksi",
        url: "/history",
        icon: History,
        roles: ["admin", "petugas_bsu", "petugas_bsi"],
      },
    ],
  },
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { user } = useAuth();
  const navGroups = groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          (!item.roles || (user && item.roles.includes(user.role))) &&
          (!item.superUserOnly || user?.isSuperUser === true),
      ),
    }))
    .filter((group) => group.items.length > 0);
  return (
    <Sidebar variant="inset" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Bank Sampah">
              <div className="flex items-center gap-3 cursor-default select-none">
                <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                  <Recycle className="size-4" />
                </div>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">Bank Sampah</span>
                  <span className="truncate text-xs text-muted-foreground">
                    Sistem Manajemen
                  </span>
                </div>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain groups={navGroups} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser />
      </SidebarFooter>
    </Sidebar>
  );
}
