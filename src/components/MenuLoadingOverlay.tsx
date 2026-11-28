import React from 'react';
import { IronRingEmblem } from './IronRingLogo';

interface MenuLoadingOverlayProps {
  visible: boolean;
  label?: string | null;
}

/**
 * Smooth screen-transition veil featuring a rotating Iron Ring Boxing crest
 * anchored in the bottom-right corner while 3D stages & arenas swap cleanly.
 */
export const MenuLoadingOverlay: React.FC<MenuLoadingOverlayProps> = ({
  visible,
  label,
}) => {
  return (
    <div
      aria-live="polite"
      aria-hidden={!visible}
      className={`fixed inset-0 z-50 transition-opacity duration-200 ${
        visible
          ? 'opacity-100 pointer-events-auto'
          : 'opacity-0 pointer-events-none'
      }`}
      style={{
        background:
          'radial-gradient(circle at 85% 85%, rgba(225, 29, 72, 0.14) 0%, rgba(7, 9, 14, 0.92) 55%, rgba(5, 6, 10, 0.97) 100%)',
      }}
    >
      {/* Bottom-Right Rotating Iron Ring Boxing Crest & Status */}
      <div className="fixed bottom-5 right-5 sm:bottom-7 sm:right-8 flex items-center gap-3.5 bg-[#090c14]/92 border border-amber-400/30 rounded-xl px-4 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.85)]">
        <div className="flex flex-col items-end text-right">
          <span className="font-display italic font-black text-sm sm:text-base tracking-wider text-white uppercase leading-none">
            IRON RING <span className="text-amber-400">BOXING</span>
          </span>
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.16em] text-slate-300 uppercase mt-1">
            {label || 'Loading...'}
          </span>
        </div>

        <div className="relative w-12 h-12 sm:w-14 sm:h-14 flex items-center justify-center shrink-0">
          {/* Outer Championship Gold Spinner Ring */}
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border-2 border-amber-400/20 border-t-amber-400 border-r-rose-500 animate-[spin_0.9s_linear_infinite] motion-reduce:animate-none"
          />
          <IronRingEmblem size={42} spinning className="drop-shadow-[0_4px_12px_rgba(245,158,11,0.35)]" />
        </div>
      </div>
    </div>
  );
};
