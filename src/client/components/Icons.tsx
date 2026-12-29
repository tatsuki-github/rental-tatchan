import type { ReactNode } from "react";
import type { ShiftRoleId } from "../../shared/shifts.ts";

interface IconProps {
  readonly className?: string;
}

function SvgIcon({
  className,
  children,
}: {
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className ?? "h-4 w-4 shrink-0"}
    >
      {children}
    </svg>
  );
}

export function RunningIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M13 5a1.5 1.5 0 1 0 0 .01" />
      <path d="m7 21 3-6 2.5 2L14 21" />
      <path d="m8 12 3-3 3 2 3-2" />
      <path d="m6 15 2-3" />
    </SvgIcon>
  );
}

export function TutorIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v16H6.5A2.5 2.5 0 0 0 4 22z" />
      <path d="M20 6.5A2.5 2.5 0 0 0 17.5 4H12v16h5.5A2.5 2.5 0 0 1 20 22z" />
    </SvgIcon>
  );
}

export function AutomationIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="4" width="7" height="6" rx="1.5" />
      <rect x="14" y="4" width="7" height="6" rx="1.5" />
      <rect x="8.5" y="14" width="7" height="6" rx="1.5" />
      <path d="M10 7h4" />
      <path d="M12 10v4" />
    </SvgIcon>
  );
}

export function CounselorIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M21 12a8 8 0 0 1-11.6 7.15L4 20.5l1.35-4.7A8 8 0 1 1 21 12z" />
      <path d="M9.5 12h5" />
      <path d="M9.5 9h3" />
    </SvgIcon>
  );
}

export function ShiftRoleIcon({
  roleId,
  className,
}: {
  readonly roleId: ShiftRoleId;
  readonly className?: string;
}) {
  switch (roleId) {
    case "running-coach":
      return <RunningIcon className={className} />;
    case "whyly-tutor":
      return <TutorIcon className={className} />;
    case "automation-engineer":
      return <AutomationIcon className={className} />;
    case "life-counselor":
      return <CounselorIcon className={className} />;
    default: {
      const exhaustiveCheck: never = roleId;
      return exhaustiveCheck;
    }
  }
}

export function CopyIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </SvgIcon>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </SvgIcon>
  );
}

export function ArrowLeftIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </SvgIcon>
  );
}

export function ArrowRightIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M5 12h14" />
      <path d="m13 6 6 6-6 6" />
    </SvgIcon>
  );
}

export function ArrowDownIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M12 5v14" />
      <path d="m6 13 6 6 6-6" />
    </SvgIcon>
  );
}

export function ChevronDownIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="m6 9 6 6 6-6" />
    </SvgIcon>
  );
}

export function RotateCcwIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </SvgIcon>
  );
}

export function ThumbsUpIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1z" />
      <path d="M7 11 11.4 4.4A1.5 1.5 0 0 1 14 5.2V10h5a2 2 0 0 1 1.96 2.4l-1.2 6A2 2 0 0 1 17.8 20H7" />
    </SvgIcon>
  );
}

export function EditNoteIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </SvgIcon>
  );
}

export function PrinterIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="7" rx="1" />
    </SvgIcon>
  );
}

export function HistoryIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
      <path d="M12 7v5l3 2" />
    </SvgIcon>
  );
}

export function CloseIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </SvgIcon>
  );
}

export function TrashIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="m6 6 1 14h10l1-14" />
    </SvgIcon>
  );
}

export function CalendarIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4" />
      <path d="M8 2v4" />
      <path d="M3 10h18" />
    </SvgIcon>
  );
}

export function BookOpenIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" />
      <path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" />
    </SvgIcon>
  );
}

export function CompassIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <circle cx="12" cy="12" r="9" />
      <polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9 16.2 7.8" />
    </SvgIcon>
  );
}

export function MailIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </SvgIcon>
  );
}

export function CreditCardIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </SvgIcon>
  );
}

export function ShareIcon({ className }: IconProps) {
  return (
    <SvgIcon className={className}>
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="m8.6 13.5 6.8 4" />
      <path d="m15.4 6.5-6.8 4" />
    </SvgIcon>
  );
}
