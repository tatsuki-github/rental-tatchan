import { useState } from "react";
import type { ShiftRoleId } from "../../shared/shifts.ts";
import { getShiftTheme } from "../shift-theme.ts";

export type TatchanAvatarSize = "sm" | "md" | "lg";

const SIZE_CLASSES: Readonly<Record<TatchanAvatarSize, string>> = {
  sm: "h-8 w-8 text-xs",
  md: "h-8 w-8 text-xs sm:h-9 sm:w-9 sm:text-sm",
  lg: "h-14 w-14 text-lg sm:h-16 sm:w-16 sm:text-xl",
};

interface TatchanAvatarProps {
  readonly roleId: ShiftRoleId | null;
  readonly size?: TatchanAvatarSize;
  readonly className?: string;
}

export function TatchanAvatar({
  roleId,
  size = "sm",
  className = "",
}: TatchanAvatarProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const theme = getShiftTheme(roleId);
  const sizeClass = SIZE_CLASSES[size];

  if (imageFailed) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold text-white shadow-xs transition-colors motion-reduce:transition-none ${sizeClass} ${theme.avatarBg} ${className}`.trim()}
      >
        た
      </span>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 bg-emerald-50 shadow-xs transition-colors motion-reduce:transition-none ${sizeClass} ${theme.primaryBorder} ${className}`.trim()}
    >
      <img
        src="/tatchan-avatar.png"
        alt=""
        decoding="async"
        onError={() => setImageFailed(true)}
        className="h-full w-full object-cover"
      />
    </span>
  );
}
