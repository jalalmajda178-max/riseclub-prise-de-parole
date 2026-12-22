import React from 'react';

interface CurvedHeaderProps {
  title: string;
  subtitle?: string;
  leftAction?: React.ReactNode;
  rightAction?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}

/**
 * Signature curved midnight (#1A1D3D) header sweeping smoothly into the
 * light cloud-white (#F5F7FC) body canvas.
 */
export function CurvedHeader({
  title,
  subtitle,
  leftAction,
  rightAction,
  children,
  className = '',
}: CurvedHeaderProps) {
  return (
    <div className={`relative bg-[#F5F7FC] ${className}`}>
      <div className="bg-[#1A1D3D] text-white px-5 pt-5 pb-5 rounded-bl-[36px] relative z-10">
        <header className="relative flex items-center justify-between gap-3 min-h-[42px]">
          <div className="w-10 shrink-0 flex items-center justify-start">
            {leftAction}
          </div>

          <div className="text-center min-w-0 flex-1">
            {subtitle && (
              <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#F25C69] leading-tight truncate">
                {subtitle}
              </p>
            )}
            <h1 className="text-[18px] font-bold text-white leading-tight truncate">
              {title}
            </h1>
          </div>

          <div className="w-10 shrink-0 flex items-center justify-end">
            {rightAction}
          </div>
        </header>

        {children && <div className="mt-4">{children}</div>}
      </div>

      {/* Inverted concave curve tucked smoothly under the bottom-right corner */}
      <div
        aria-hidden="true"
        className="w-full h-9 bg-[#1A1D3D] relative overflow-hidden -mt-px"
      >
        <div className="w-full h-full bg-[#F5F7FC] rounded-tr-[36px]" />
      </div>
    </div>
  );
}
