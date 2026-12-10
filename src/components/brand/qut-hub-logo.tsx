import Image from "next/image";
import { cn } from "@/lib/utils";

export function QutHubLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <Image
      src="/icons/icon-192.png"
      alt="青理知库 QUT-Hub 徽标"
      width={192}
      height={192}
      priority
      className={cn("rounded-xl object-cover shadow-xs", className)}
    />
  );
}
