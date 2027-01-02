import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { PetugasRole } from "@/lib/types";
import type { LucideIcon } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

export type NavItem = {
  title: string;
  url: string;
  icon?: LucideIcon;
  roles?: PetugasRole[];
  superUserOnly?: boolean;
};

export function NavMain({
  groups,
}: {
  groups: { label: string; items: NavItem[] }[];
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <>
      {groups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarGroupContent className="flex flex-col gap-2">
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    isActive={location.pathname === item.url}
                    onClick={() => {
                      navigate(item.url);
                      if (isMobile) setOpenMobile(false);
                    }}
                    tooltip={item.title}
                  >
                    {item.icon && <item.icon />}
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}
