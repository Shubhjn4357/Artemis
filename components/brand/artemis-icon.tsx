import React from "react";
import { cn } from "@/lib/utils";

interface ArtemisIconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  size?: number | string;
}

/**
 * Official Artemis Style Studio Vector Icon
 * A vibrant, modern crescent and play-aperture with glowing cyan-fuchsia gradient
 * with transparent background.
 */
export function ArtemisIcon({ className, size = 24, ...props }: ArtemisIconProps) {
  const iconId = React.useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      {...props}
    >
      <defs>
        <linearGradient
          id={`artemis-grad-crescent-${iconId}`}
          x1="6"
          y1="8"
          x2="42"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#00F2FE" />
          <stop offset="50%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>

        <linearGradient
          id={`artemis-grad-arrow-${iconId}`}
          x1="18"
          y1="14"
          x2="36"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#F43F5E" />
        </linearGradient>

        <filter id={`artemis-glow-${iconId}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#8B5CF6" floodOpacity="0.35" />
        </filter>
      </defs>

      {/* Artemis Crescent Arc */}
      <path
        d="M24 4C12.954 4 4 12.954 4 24s8.954 20 20 20c7.87 0 14.715-4.545 17.95-11.135a2 2 0 0 0-2.6-2.695C35.98 31.79 31.25 33 26 33 16.61 33 9 25.39 9 16c0-4.63 1.05-8.91 2.92-12.72a2 2 0 0 0-2.34-2.82C7.32 1.25 5.6 2.54 4 4"
        fill={`url(#artemis-grad-crescent-${iconId})`}
        filter={`url(#artemis-glow-${iconId})`}
      />

      {/* Artemis Center Play Aperture Arrow */}
      <path
        d="M20 15.5C20 14.34 21.26 13.62 22.25 14.21L33.4 20.83C34.37 21.41 34.37 22.84 33.4 23.42L22.25 30.04C21.26 30.63 20 29.91 20 28.75V15.5Z"
        fill={`url(#artemis-grad-arrow-${iconId})`}
      />
    </svg>
  );
}

export default ArtemisIcon;
