import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { mediaUrl } from "@/lib/api/client";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function UserAvatar({ name, src, className }: { name?: string | null; src?: string | null; className?: string }) {
  return (
    <Avatar className={cn("size-9 ring-2 ring-primary/40 ring-offset-2 ring-offset-background", className)}>
      {src && <AvatarImage src={mediaUrl(src)} alt={name ?? ""} className="object-cover" />}
      <AvatarFallback className="bg-gradient-to-br from-primary to-violet-700 text-xs font-semibold text-white">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
