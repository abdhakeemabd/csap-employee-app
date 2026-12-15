import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { mediaUrl } from "@/lib/api/client";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

export function UserAvatar({ name, src, className }: { name?: string | null; src?: string | null; className?: string }) {
  return (
    <Avatar className={cn("size-9", className)}>
      {src && <AvatarImage src={mediaUrl(src)} alt={name ?? ""} className="object-cover" />}
      <AvatarFallback className="bg-gradient-to-br from-pink-200 to-violet-300 text-[13px] font-semibold text-violet-900">
        {initials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
