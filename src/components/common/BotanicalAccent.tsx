export function BotanicalLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="19" fill="#F0E7DB" stroke="#D8CCB9" strokeWidth="1" />
      <path
        d="M20 30C20 22 20 14 20 9"
        stroke="#829675"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M20 23C15.5 22.5 12.5 19.2 12.5 14.5C16.8 14.5 19.6 17.4 20 23Z"
        fill="#C3D3B5"
        stroke="#829675"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M20 20C24.5 19.5 27.5 16.2 27.5 11.5C23.2 11.5 20.4 14.4 20 20Z"
        fill="#EBCDD2"
        stroke="#829675"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M15.5 29.5C17.2 28.4 22.8 28.4 24.5 29.5"
        stroke="#829675"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SoftLeafDivider() {
  return (
    <div className="flex items-center justify-center gap-3 py-2" aria-hidden="true">
      <span className="h-px flex-1 bg-[#E4DACD]" />
      <svg width="20" height="14" viewBox="0 0 20 14" fill="none">
        <path
          d="M10 12C10 7.5 13 3.5 18 2.5C17 7.5 13.8 11 10 12Z"
          fill="#C3D3B5"
        />
        <path
          d="M10 12C10 7.5 7 3.5 2 2.5C3 7.5 6.2 11 10 12Z"
          fill="#EBCDD2"
        />
      </svg>
      <span className="h-px flex-1 bg-[#E4DACD]" />
    </div>
  );
}
