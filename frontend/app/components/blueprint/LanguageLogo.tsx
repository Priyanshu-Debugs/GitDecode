import { cn } from "@/lib/utils";

/**
 * Self-contained brand SVG icons for the 10 Tree-sitter languages supported
 * by GitDecode. Crisp at every DPI with zero external network dependencies.
 */
export function LanguageLogo({
  language,
  size = 22,
  className,
}: {
  language: string;
  size?: number;
  className?: string;
}) {
  const key = language.toLowerCase();
  const base = cn("shrink-0", className);

  if (key === "typescript") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <rect width="24" height="24" rx="3" fill="#3178C6" />
        <path
          d="M5.4 11.4h6.1v1.4H9.3v6.8H7.6v-6.8H5.4v-1.4Zm7.3 6.2c.4.3 1.1.7 2 .7 1 0 1.6-.4 1.6-1.1 0-.6-.4-1-1.5-1.4-1.5-.5-2.4-1.3-2.4-2.5 0-1.4 1.2-2.4 3.1-2.4.9 0 1.6.2 2.1.5l-.4 1.4c-.3-.2-.9-.5-1.7-.5-.9 0-1.4.4-1.4.9 0 .6.5.9 1.6 1.3 1.6.6 2.3 1.3 2.3 2.6 0 1.4-1.1 2.6-3.4 2.6-1 0-1.9-.3-2.4-.6l.5-1.5Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key === "javascript") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <rect width="24" height="24" rx="3" fill="#F7DF1E" />
        <path
          d="M11.6 11.3v5.7c0 2.1-1.1 2.9-2.8 2.9-.8 0-1.5-.2-2-.5l.5-1.4c.3.2.8.4 1.3.4.8 0 1.2-.4 1.2-1.6v-5.5h1.8Zm1.8 6.4c.5.3 1.2.6 2 .6.9 0 1.4-.4 1.4-1 0-.6-.4-.9-1.4-1.3-1.4-.5-2.3-1.3-2.3-2.5 0-1.4 1.2-2.4 3-2.4.9 0 1.6.2 2.1.5l-.5 1.4c-.3-.2-.9-.4-1.6-.4-.9 0-1.3.4-1.3.9 0 .6.5.9 1.6 1.3 1.5.6 2.2 1.3 2.2 2.6 0 1.4-1.1 2.6-3.3 2.6-1 0-1.9-.3-2.4-.6l.5-1.5Z"
          fill="#062314"
        />
      </svg>
    );
  }

  if (key === "python") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <path
          d="M11.9 2C7.4 2 7.7 3.9 7.7 3.9V6h4.4v.7H5.9S2.8 6.3 2.8 10.9c0 4.6 2.7 4.4 2.7 4.4h1.6v-2.1s-.1-2.7 2.7-2.7h4.6s2.6.1 2.6-2.5V4.6S17.4 2 11.9 2Zm-2.5 1.6a.85.85 0 1 1 0 1.7.85.85 0 0 1 0-1.7Z"
          fill="#3776AB"
        />
        <path
          d="M12.1 22c4.5 0 4.2-1.9 4.2-1.9V18h-4.4v-.7h6.2s3.1.4 3.1-4.2c0-4.6-2.7-4.4-2.7-4.4h-1.6v2.1s.1 2.7-2.7 2.7H9.6S7 13.4 7 16v3.4S6.6 22 12.1 22Zm2.5-1.6a.85.85 0 1 1 0-1.7.85.85 0 0 1 0 1.7Z"
          fill="#FFD43B"
        />
      </svg>
    );
  }

  if (key === "go") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <rect width="24" height="24" rx="3" fill="#00ADD8" />
        <path
          d="M3.2 10.1h3.2M2.5 12h3.4M3.5 13.9h2.6"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M10.4 12.2h3.5c-.2 1.7-1.4 3.1-3.3 3.1a3.4 3.4 0 0 1 0-6.8c1.1 0 2 .5 2.6 1.2l-1.2 1a1.6 1.6 0 0 0-1.4-.6 1.8 1.8 0 1 0 0 3.6c.9 0 1.4-.4 1.6-1h-1.8v-.5Zm7.6-3.7a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8Zm0 1.7a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key === "rust") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="#062314" strokeWidth="2.1" strokeDasharray="2.3 1.7" />
        <circle cx="12" cy="12" r="6.8" fill="none" stroke="#062314" strokeWidth="1.2" />
        <path
          d="M9.1 15.6V8.6h3.5c1.5 0 2.5.8 2.5 2.1 0 1-.6 1.7-1.5 2l1.7 2.9h-1.8l-1.5-2.6h-1.2v2.6H9.1Zm1.7-4h1.6c.6 0 1-.3 1-.8s-.4-.8-1-.8h-1.6v1.6Z"
          fill="#062314"
        />
      </svg>
    );
  }

  if (key === "c++" || key === "cpp") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <polygon points="12,1.8 21,6.9 21,17.1 12,22.2 3,17.1 3,6.9" fill="#00599C" />
        <path
          d="M12.2 8.2a4.3 4.3 0 1 0 0 7.6l-1.3-1.4a2.4 2.4 0 1 1 0-4.8l1.3-1.4Z"
          fill="#FFFFFF"
        />
        <path
          d="M15.4 10.6h.8v1h1v.8h-1v1h-.8v-1h-1v-.8h1v-1Zm3.1 0h.8v1h1v.8h-1v1h-.8v-1h-1v-.8h1v-1Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  if (key === "java") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <path
          d="M12.4 3.5c1.1 1.4-1.4 2.6-1.4 4.1 0 .8.6 1.5 1.1 2.1M15.2 4.8c.7 1.1-1 1.9-1 3.1 0 .6.4 1.1.8 1.5"
          fill="none"
          stroke="#E76F00"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M6.4 11.4h9.4v4.1a4 4 0 0 1-4 4H10.4a4 4 0 0 1-4-4v-4.1Zm9.4 1h1.3a1.8 1.8 0 0 1 0 3.6h-1.3"
          fill="none"
          stroke="#5382A1"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M5.5 21h11.6"
          stroke="#5382A1"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (key === "ruby") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <polygon points="6.2,4.5 17.8,4.5 21.5,9.6 12,20.5 2.5,9.6" fill="#CC342D" />
        <polygon points="6.2,4.5 12,9.6 2.5,9.6" fill="#E35A52" />
        <polygon points="17.8,4.5 21.5,9.6 12,9.6" fill="#A8241E" />
        <polygon points="6.2,4.5 17.8,4.5 12,9.6" fill="#F27972" />
        <polygon points="2.5,9.6 12,9.6 12,20.5" fill="#B52B25" />
      </svg>
    );
  }

  if (key === "php") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <ellipse cx="12" cy="12" rx="11" ry="6.8" fill="#777BB4" />
        <text
          x="12"
          y="12.6"
          textAnchor="middle"
          dominantBaseline="central"
          fontFamily="ui-sans-serif, system-ui, sans-serif"
          fontSize="7.4"
          fontWeight="800"
          fontStyle="italic"
          fill="#FFFFFF"
          letterSpacing="-0.3"
        >
          php
        </text>
      </svg>
    );
  }

  if (key === "swift") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" className={base} aria-hidden="true">
        <rect width="24" height="24" rx="4.5" fill="#F05138" />
        <path
          d="M17.2 15.6c.4-1.7.1-3.8-1-5.6-.7-1.2-1.7-2.2-2.7-2.9.8 1.5 1.1 3.1.8 4.4-1.4-.9-3-2.3-4.6-4.1.6 1.5 1.6 3.1 2.9 4.5-1.5-.8-3.1-2-4.7-3.5.7 1.4 2.1 3.1 3.7 4.6-.9.4-2 .5-3.2.3-1-.2-1.9-.6-2.7-1.2 1.2 2.4 3.6 4.2 6.5 4.4 1.6.1 3.1-.3 4.2-1.1.7.3 1.4.8 1.9 1.6-.1-1-.5-1.6-1.1-1.4Z"
          fill="#FFFFFF"
        />
      </svg>
    );
  }

  return (
    <span
      className={cn(
        "grid place-items-center rounded-[2px] bg-[#062314] font-mono text-[10px] font-medium text-[#4DEA9C]",
        base
      )}
      style={{ width: size, height: size }}
    >
      {language.slice(0, 2).toUpperCase()}
    </span>
  );
}
