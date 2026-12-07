'use client';

import React from 'react';
import {
  FaArrowsUpDownLeftRight,
  FaArrowsRotate,
  FaExpand,
  FaVectorSquare,
  FaCircleHalfStroke,
  FaClone,
  FaBezierCurve,
  FaCube,
} from 'react-icons/fa6';

export type AnimatableProperty =
  | 'Position'
  | 'Rotation'
  | 'Scale'
  | 'Shape Size'
  | 'Material (Unlink Asset)'
  | 'Opacity'
  | 'Cloner'
  | 'Align To Path';

interface AddTrackPopoverProps {
  onSelectProperty: (prop: AnimatableProperty) => void;
  onClose: () => void;
}

/**
 * Blueprint Animation Add-Property Track Popover.
 * Matches Blueprint Screenshot 2026-10-12 212222.
 */
export const AddTrackPopover: React.FC<AddTrackPopoverProps> = ({
  onSelectProperty,
  onClose,
}) => {
  const options: { id: AnimatableProperty; icon: React.ReactNode }[] = [
    { id: 'Position', icon: <FaArrowsUpDownLeftRight /> },
    { id: 'Rotation', icon: <FaArrowsRotate /> },
    { id: 'Scale', icon: <FaExpand /> },
    { id: 'Shape Size', icon: <FaVectorSquare /> },
    { id: 'Material (Unlink Asset)', icon: <FaCube /> },
    { id: 'Opacity', icon: <FaCircleHalfStroke /> },
    { id: 'Cloner', icon: <FaClone /> },
    { id: 'Align To Path', icon: <FaBezierCurve /> },
  ];

  return (
    <div className="w-56 bg-elevated/95 border border-card-border/80 rounded-xl shadow-2xl py-1.5 backdrop-blur-md text-xs select-none z-50 animate-in fade-in zoom-in-95 duration-150">
      <div className="px-3 py-1 text-[9px] uppercase font-bold text-secondary tracking-wider">
        Add Animated Property
      </div>
      {options.map((opt) => (
        <button
          key={opt.id}
          onClick={() => {
            onSelectProperty(opt.id);
            onClose();
          }}
          className="w-full px-3 py-1.5 text-left text-foreground hover:bg-surface flex items-center space-x-2.5 transition-colors cursor-pointer text-xs"
        >
          <span className="text-secondary text-xs">{opt.icon}</span>
          <span className="font-medium">{opt.id}</span>
        </button>
      ))}
    </div>
  );
};
