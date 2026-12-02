import { cx } from "@/lib/cx";

/** The pet's photo, or its initial on a brand tint when there is none. */
export function PetAvatar({
  name,
  photo,
  size = "md",
}: {
  name: string;
  photo?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const box = { sm: "h-9 w-9 text-sm", md: "h-12 w-12 text-lg", lg: "h-20 w-20 text-3xl" }[size];
  return photo ? (
    <img src={photo} alt="" className={cx(box, "shrink-0 rounded-full object-cover")} />
  ) : (
    <span
      aria-hidden="true"
      className={cx(box, "grid shrink-0 place-items-center rounded-full bg-brand-tint font-bold text-brand-text")}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}
