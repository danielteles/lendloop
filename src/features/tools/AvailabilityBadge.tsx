import type { Availability } from "@convex/lib/views";
import { formatDateRange } from "@/shared/lib/dates";
import { Badge } from "@/shared/ui/Badge";

export function AvailabilityBadge({ availability }: { availability: Availability }) {
  if (availability.state === "available") return <Badge tone="green">Available</Badge>;
  return (
    <Badge tone="amber">
      On loan until {formatDateRange(availability.until, availability.until)}
    </Badge>
  );
}
