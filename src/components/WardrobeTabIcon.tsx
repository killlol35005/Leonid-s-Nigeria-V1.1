import type { AdminCategoryTabId } from '../lib/wardrobeTabs';

/** Rich cartoon-outlined 3D game icons matching the Player Card art style */
export function WardrobeTabIcon({
  id,
  active = false,
  className = 'w-8 h-8 lg:w-9 lg:h-9',
}: {
  id: AdminCategoryTabId;
  active?: boolean;
  className?: string;
}) {
  switch (id) {
    case 'shirts':
      return (
        <svg viewBox="0 0 40 40" className={`${className} drop-shadow-[0_2px_2px_rgba(0,30,90,0.4)]`} aria-hidden="true">
          <path
            d="M12.5 8 Q20 13 27.5 8 L36 14.5 L31.2 22.8 L27.2 20.4 L27.2 32.5 Q20 34.4 12.8 32.5 L12.8 20.4 L8.8 22.8 L4 14.5 Z"
            fill={active ? '#FFFFFF' : '#E0F2FE'}
            stroke="#002878"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M14.5 9.5 Q20 15.5 25.5 9.5" fill="#7DD3FC" stroke="#002878" strokeWidth="2.1" strokeLinecap="round" />
          <path d="M15 26.5 H25" stroke="#BAE6FD" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="13.5" cy="14" r="1.4" fill="#FFFFFF" opacity="0.9" />
        </svg>
      );
    case 'hats':
      return (
        <svg viewBox="0 0 40 40" className={`${className} drop-shadow-[0_2px_2px_rgba(120,53,15,0.4)]`} aria-hidden="true">
          <path
            d="M8.5 24 C8.5 14 13.5 9.5 20.5 9.5 C27 9.5 31 14 31 24 Z"
            fill={active ? '#FFFFFF' : '#FEF3C7'}
            stroke="#78350F"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path
            d="M17 10.5 C15 15 14.5 19 14.5 23.5"
            fill="none"
            stroke="#FDE68A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d="M7 23.5 Q21.5 22 35 26 Q28.5 30.5 15 29.2 Q7.5 28.5 7 23.5 Z"
            fill="#FBBF24"
            stroke="#78350F"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <circle cx="20" cy="9.5" r="2.7" fill="#FEF08A" stroke="#78350F" strokeWidth="2.2" />
        </svg>
      );
    case 'glasses':
      return (
        <svg viewBox="0 0 40 40" className={`${className} drop-shadow-[0_2px_2px_rgba(17,94,89,0.4)]`} aria-hidden="true">
          <path d="M3 18 L6.2 20.5" stroke="#134E4A" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M37 18 L33.8 20.5" stroke="#134E4A" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="12.5" cy="21.5" r="7.2" fill={active ? '#FFFFFF' : '#CCFBF1'} stroke="#134E4A" strokeWidth="2.8" />
          <circle cx="27.5" cy="21.5" r="7.2" fill={active ? '#FFFFFF' : '#CCFBF1'} stroke="#134E4A" strokeWidth="2.8" />
          <path d="M19.7 20.5 Q20 17.5 20.3 20.5" fill="none" stroke="#134E4A" strokeWidth="3" strokeLinecap="round" />
          <circle cx="12.5" cy="21.5" r="4.3" fill="#5EEAD4" opacity="0.65" />
          <circle cx="27.5" cy="21.5" r="4.3" fill="#5EEAD4" opacity="0.65" />
          <path d="M9.5 18.5 L12.5 16.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M24.5 18.5 L27.5 16.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'bags':
      return (
        <svg viewBox="0 0 40 40" className={`${className} drop-shadow-[0_2px_2px_rgba(136,19,55,0.4)]`} aria-hidden="true">
          <path d="M15.5 11.5 C15.5 6.8 24.5 6.8 24.5 11.5" fill="none" stroke="#881337" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="9.5" y="11.5" width="21" height="21" rx="7" fill={active ? '#FFFFFF' : '#FFE4E6'} stroke="#881337" strokeWidth="2.8" />
          <rect x="13" y="21.5" width="14" height="7.8" rx="3.2" fill="#FDA4AF" stroke="#881337" strokeWidth="2.2" />
          <path d="M13 17.2 Q20 20.2 27 17.2" fill="none" stroke="#881337" strokeWidth="2.2" strokeLinecap="round" />
          <rect x="18.2" y="17.8" width="3.6" height="3.2" rx="1" fill="#FDE047" stroke="#881337" strokeWidth="1.5" />
        </svg>
      );
    case 'special':
      return (
        <svg viewBox="0 0 40 40" className={`${className} drop-shadow-[0_2px_2px_rgba(76,29,149,0.45)]`} aria-hidden="true">
          <path
            d="M20 5.5 L24.2 14.3 L33.8 15.6 L26.7 22.3 L28.6 31.8 L20 27.1 L11.4 31.8 L13.3 22.3 L6.2 15.6 L15.8 14.3 Z"
            fill={active ? '#FEF08A' : '#FDE68A'}
            stroke="#3B0764"
            strokeWidth="2.7"
            strokeLinejoin="round"
          />
          <path
            d="M20 9.8 L22.2 14.4 L26.8 15.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          <circle cx="31.5" cy="8.5" r="2" fill="#FFFFFF" opacity="0.95" />
        </svg>
      );
    case 'avatar':
      return (
        <svg viewBox="0 0 40 40" className={`${className} drop-shadow-[0_2px_2px_rgba(6,78,59,0.4)]`} aria-hidden="true">
          <path
            d="M10 28 C10 15 14 9.5 20 9.5 C26 9.5 30 15 30 28 C30 32.5 26 34 20 34 C14 34 10 32.5 10 28 Z"
            fill={active ? '#FFFFFF' : '#D1FAE5'}
            stroke="#064E3B"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M12.5 13 L10 6.5 L16 10.5 Z" fill="#6EE7B7" stroke="#064E3B" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M27.5 13 L30 6.5 L24 10.5 Z" fill="#6EE7B7" stroke="#064E3B" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="15.8" cy="21" r="2.2" fill="#064E3B" />
          <circle cx="24.2" cy="21" r="2.2" fill="#064E3B" />
          <circle cx="15.2" cy="20.2" r="0.8" fill="#FFFFFF" />
          <circle cx="23.6" cy="20.2" r="0.8" fill="#FFFFFF" />
          <path d="M16.5 26.5 Q20 29.8 23.5 26.5" fill="none" stroke="#064E3B" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}
