import { Icon } from "@iconify/react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type SolarIconData = Exclude<ComponentProps<typeof Icon>["icon"], string>;

export function SolarIcon({ icon, className }: { icon: SolarIconData; className?: string }) {
  return (
    <Icon
      ssr
      icon={icon}
      width="1em"
      height="1em"
      aria-hidden
      className={cn("inline-block shrink-0", className)}
    />
  );
}
