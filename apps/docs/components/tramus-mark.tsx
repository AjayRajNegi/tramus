/** The Tramus logo: three linked request blocks. Matches apps/web. */
export function TramusMark({
  className,
  size,
}: {
  className?: string;
  /** Fixed pixel size, for places without CSS such as OG images. */
  size?: number;
}) {
  return (
    <svg
      aria-hidden
      className={className}
      fill="none"
      height={size}
      viewBox="0 0 24 24"
      width={size}
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 7.5v3.5M12 11 6.5 16M12 11l5.5 5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
      <rect
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.6"
        width="7"
        x="8.5"
        y="2.5"
      />
      <rect
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.6"
        width="7"
        x="3"
        y="16.5"
      />
      <rect
        fill="currentColor"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.6"
        width="7"
        x="14"
        y="16.5"
      />
    </svg>
  );
}
