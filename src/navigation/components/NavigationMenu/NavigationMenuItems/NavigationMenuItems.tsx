import styles from "./NavigationMenuItems.module.scss";
import { useNavigationItems } from "@/navigation/hooks/useNavigationItems";
import { List } from "@/shared/components/List";
import { NavigationMenuItem } from "@/navigation/components/NavigationMenu/NavigationMenuItem/NavigationMenuItem";
import type { NavigationMenuItemConfig } from "@/navigation/components/NavigationMenu/types";

type NavigationMenuItemsProps = {
  id?: string;
  onItemClick?: () => void;
};

export const NavigationMenuItems = ({
  id,
  onItemClick,
}: NavigationMenuItemsProps) => {
  const routes = useNavigationItems("menu");

  const items: NavigationMenuItemConfig[] = routes.map((route) => ({
    id: route.path,
    label: route.meta.navigation?.label ?? route.meta.title,
    type: "link" as const,
    to: route.path,
  }));

  return (
    <div id={id} className={styles.menuItems}>
      <List>
        {items.map((item) => (
          <NavigationMenuItem
            key={item.id}
            item={item}
            onSelect={onItemClick}
          />
        ))}
      </List>
    </div>
  );
};
