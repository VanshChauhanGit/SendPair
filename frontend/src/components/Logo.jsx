export function Logo({ className = '', showTagline = false }) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg
        width="30"
        height="30"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect width="32" height="32" rx="8" fill="#5B4DF5" />
        {/* Back paired envelope outline */}
        <path
          d="M7 11.5C7 10.6716 7.67157 10 8.5 10H18.5C19.3284 10 20 10.6716 20 11.5V17.5C20 18.3284 19.3284 19 18.5 19H8.5C7.67157 19 7 18.3284 7 17.5V11.5Z"
          stroke="white"
          strokeOpacity="0.65"
          strokeWidth="1.6"
        />
        {/* Front paired envelope */}
        <rect x="12" y="13" width="13" height="9" rx="1.5" fill="white" />
        <path
          d="M12.75 14L18.5 18L24.25 14"
          stroke="#5B4DF5"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Link dot accent */}
        <circle cx="22.5" cy="9.5" r="2.2" fill="#10B981" stroke="#5B4DF5" strokeWidth="1.2" />
      </svg>
      <div className="leading-tight">
        <div className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
          Send<span className="text-brand">Pair</span>
        </div>
        {showTagline && (
          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
            Pair any email. Send from anywhere.
          </div>
        )}
      </div>
    </div>
  );
}
