'use client';

import React from 'react';
import { BookOpen } from 'lucide-react';

interface BookCoverThumbProps {
  name: string;
  level?: string;
  coverImage?: string;
  coverColor?: string;
  className?: string;
  compact?: boolean;
}

export const BookCoverThumb: React.FC<BookCoverThumbProps> = ({
  name,
  level,
  coverImage,
  coverColor = '#3b5bdb',
  className = 'aspect-[4/3] w-full',
  compact = false,
}) => {
  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden shrink-0 ${className}`}
      style={{
        background: `linear-gradient(145deg, ${coverColor || '#3b5bdb'} 0%, #0f172a 100%)`,
      }}
    >
      {coverImage ? (
        <img
          src={coverImage}
          alt={name}
          className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.04]"
        />
      ) : (
        <div
          className={`flex flex-col items-center justify-center text-center text-white/95 ${
            compact ? 'gap-0.5 p-1' : 'gap-1 p-2'
          }`}
        >
          <BookOpen className={compact ? 'w-4 h-4 opacity-90' : 'w-6 h-6 opacity-85'} />
          {level && !compact && (
            <bdi dir="ltr" className="font-mono-num text-[11px] font-bold">
              {level}
            </bdi>
          )}
        </div>
      )}
    </div>
  );
};
