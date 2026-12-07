import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

export const IconRectangle: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
    <rect x="2" y="2" width="12" height="12" rx="2" />
  </svg>
);

export const IconEllipse: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
    <circle cx="8" cy="8" r="6" />
  </svg>
);

export const IconTriangle: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className={className}>
    <polygon points="8 2.5, 14 13.5, 2 13.5" />
  </svg>
);

export const IconPolygon: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className={className}>
    <polygon points="8 2, 14 6.5, 12 14, 4 14, 2 6.5" />
  </svg>
);

export const IconStar: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" className={className}>
    <polygon points="8 2, 9.8 5.8, 14 6.4, 11 9.3, 11.7 13.5, 8 11.4, 4.3 13.5, 5 9.3, 2 6.4, 6.2 5.8" />
  </svg>
);

export const IconCube: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" className={className}>
    <path d="M8 1.5L14 5V11L8 14.5L2 11V5L8 1.5Z" />
    <path d="M8 1.5V14.5" />
    <path d="M14 5L8 8L2 5" />
  </svg>
);

export const IconSphere: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" className={className}>
    <circle cx="8" cy="8" r="6" />
    <ellipse cx="8" cy="8" rx="6" ry="2.2" />
    <ellipse cx="8" cy="8" rx="2.2" ry="6" />
  </svg>
);

export const IconCylinder: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
    <ellipse cx="8" cy="4" rx="5" ry="2" />
    <path d="M3 4V12C3 13.1 5.2 14 8 14C10.8 14 13 13.1 13 12V4" />
  </svg>
);

export const IconTorus: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" className={className}>
    <ellipse cx="8" cy="8" rx="6.5" ry="5.5" />
    <ellipse cx="8" cy="8" rx="3.2" ry="2.4" />
  </svg>
);

export const IconHelix: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" className={className}>
    <ellipse cx="8" cy="3.5" rx="4.5" ry="1.5" />
    <path d="M3.5 3.5C3.5 5.5 12.5 5.5 12.5 8C12.5 10.5 3.5 10.5 3.5 12.5C3.5 14 7 14.5 8 14.5C12.5 14.5 12.5 12.5 12.5 12.5" />
  </svg>
);

export const IconCone: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" className={className}>
    <ellipse cx="8" cy="13" rx="5.5" ry="1.8" />
    <path d="M2.5 13L8 2L13.5 13" />
  </svg>
);

export const IconPyramid: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" className={className}>
    <polygon points="8 2, 14 13.5, 2 13.5" />
    <line x1="8" y1="2" x2="8" y2="13.5" />
  </svg>
);

export const IconIcosahedron: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" className={className}>
    <polygon points="8 1.5, 14 5, 14 11, 8 14.5, 2 11, 2 5" />
    <polygon points="8 4.5, 12 7.5, 12 11, 8 12.5, 4 11, 4 7.5" />
    <line x1="8" y1="1.5" x2="8" y2="4.5" />
  </svg>
);

export const IconDodecahedron: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" className={className}>
    <polygon points="8 1.5, 13.5 4.5, 14.5 10.5, 10 14.5, 6 14.5, 1.5 10.5, 2.5 4.5" />
    <polygon points="8 5, 11.5 7.5, 10 11.5, 6 11.5, 4.5 7.5" />
  </svg>
);

export const IconTorusKnot: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" className={className}>
    <circle cx="8" cy="5" r="3" />
    <circle cx="5" cy="11" r="3" />
    <circle cx="11" cy="11" r="3" />
  </svg>
);

export const IconText: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className}>
    <path d="M3 4H13" />
    <path d="M8 4V13" />
  </svg>
);

export const IconPointer: React.FC<IconProps> = ({ className = 'w-3.5 h-3.5', size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className}>
    <path d="M3.5 2.5L12.5 7L7.5 8.5L5.5 13.5L3.5 2.5Z" />
  </svg>
);
