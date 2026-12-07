import { cn } from "@northnectar/ui";
import { StarIcon } from "@northnectar/ui/icons";

const Row = ({ size }: { size: number }) => (
  <span className="flex gap-[2px]">
    {Array.from({ length: 5 }, (_, i) => (
      <StarIcon key={i} size={size} className="flex-none" />
    ))}
  </span>
);

/** Five stars filled to the exact rating, so 4.3 never looks like 5. */
export function Stars({
  value,
  size = 16,
  className,
}: {
  value: number;
  size?: number;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={`Rated ${value} out of 5`}
      className={cn("relative inline-flex flex-none", className)}
    >
      <span className="text-[#e3d8bf]">
        <Row size={size} />
      </span>
      <span
        className="absolute inset-y-0 left-0 overflow-hidden text-[#c8771f]"
        style={{ width: `${(value / 5) * 100}%` }}
      >
        <Row size={size} />
      </span>
    </span>
  );
}
