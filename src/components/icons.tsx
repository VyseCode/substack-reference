type IconProps = { size?: number; className?: string };

function base(size: number, className?: string) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };
}

export function SearchIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
}
export function BellIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" /><path d="M13.7 20a2 2 0 0 1-3.4 0" /></svg>);
}
export function HeartIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.2a5 5 0 1 1 7.5 6.4Z" /></svg>);
}
export function HeartFilledIcon({ size = 20, className }: IconProps) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden><path d="M19.5 12.6 12 20l-7.5-7.4A5 5 0 1 1 12 6.2a5 5 0 1 1 7.5 6.4Z" /></svg>);
}
export function CommentIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4c-1.5 0-3-.4-4.2-1.1L3 20l1.2-5.3A8.4 8.4 0 1 1 21 11.5Z" /></svg>);
}
export function BookmarkIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z" /></svg>);
}
export function BookmarkFilledIcon({ size = 20, className }: IconProps) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden><path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2Z" /></svg>);
}
export function ShareIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="m16 6-4-4-4 4" /><path d="M12 2v13" /></svg>);
}
export function LockIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>);
}
export function PlusIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M12 5v14M5 12h14" /></svg>);
}
export function HomeIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7h-6v7H4a1 1 0 0 1-1-1Z" /></svg>);
}
export function InboxIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.7 4H7.3a2 2 0 0 0-1.8 1.1Z" /></svg>);
}
export function CompassIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><circle cx="12" cy="12" r="10" /><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9" /></svg>);
}
export function ChartIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M3 3v18h18" /><path d="M7 15v3M12 10v8M17 6v12" /></svg>);
}
export function PlayIcon({ size = 20, className }: IconProps) {
  return (<svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden><path d="M8 5v14l11-7Z" /></svg>);
}
export function HeadphonesIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3ZM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3Z" /></svg>);
}
export function TrophyIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.7V17c0 .6-.4 1-1 1H8a1 1 0 0 1-1-1v-5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v5a1 1 0 0 1-1 1h-1c-.6 0-1-.4-1-1v-2.3" /><path d="M6 4h12v6a6 6 0 0 1-12 0Z" /></svg>);
}
export function FlaskIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M9 3h6" /><path d="M10 3v6L4.5 19a2 2 0 0 0 1.8 3h11.4a2 2 0 0 0 1.8-3L14 9V3" /><path d="M7.5 14h9" /></svg>);
}
export function LayersIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="m12 2 9 5-9 5-9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 17 9 5 9-5" /></svg>);
}
export function MailIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></svg>);
}
export function FlameIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4.2 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5Z" /></svg>);
}
export function SettingsIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.9.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.9v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1Z" /></svg>);
}
export function PenIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></svg>);
}
export function TrashIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>);
}
export function XIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M18 6 6 18M6 6l12 12" /></svg>);
}
export function CheckIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M20 6 9 17l-5-5" /></svg>);
}
export function ChevronDownIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="m6 9 6 6 6-6" /></svg>);
}
export function ClockIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></svg>);
}
export function UsersIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9" /><path d="M16 3.1a4 4 0 0 1 0 7.8" /></svg>);
}
export function EyeIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" /><circle cx="12" cy="12" r="3" /></svg>);
}
export function DollarIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M12 2v20" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>);
}
export function HistoryIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M3 12a9 9 0 1 0 9-9 9.7 9.7 0 0 0-6.7 2.8L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></svg>);
}
export function LogOutIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg>);
}
export function ArrowLeftIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="m12 19-7-7 7-7" /><path d="M19 12H5" /></svg>);
}
export function SendIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></svg>);
}
export function BookOpenIcon({ size = 20, className }: IconProps) {
  return (<svg {...base(size, className)}><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2Z" /><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7Z" /></svg>);
}
