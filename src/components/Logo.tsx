export function Logo({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="10" width="52" height="48" rx="10" fill="#1D4ED8" />
      <rect x="6" y="10" width="52" height="14" rx="10" fill="#1E40AF" />
      <rect x="6" y="18" width="52" height="6" fill="#1E40AF" />
      <rect
        x="17"
        y="4"
        width="6"
        height="12"
        rx="3"
        fill="#FFFFFF"
        stroke="#1D4ED8"
        strokeWidth="2"
      />
      <rect
        x="41"
        y="4"
        width="6"
        height="12"
        rx="3"
        fill="#FFFFFF"
        stroke="#1D4ED8"
        strokeWidth="2"
      />
      <rect
        x="15"
        y="30"
        width="8"
        height="6"
        rx="2"
        fill="#93C5FD"
        fillOpacity="0.55"
      />
      <rect
        x="15"
        y="41"
        width="8"
        height="6"
        rx="2"
        fill="#93C5FD"
        fillOpacity="0.55"
      />
      <rect
        x="28"
        y="30"
        width="8"
        height="6"
        rx="2"
        fill="#93C5FD"
        fillOpacity="0.55"
      />
      <circle
        cx="43"
        cy="43"
        r="14"
        fill="#FFFFFF"
        stroke="#F97316"
        strokeWidth="6"
      />
      <circle cx="43" cy="43" r="11" stroke="#EA580C" strokeWidth="1" />
      <path
        d="M43 29V36M43 50V57M29 43H36M50 43H57"
        stroke="#FFFFFF"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

