// Hand-drawn dark-outlined stationery stickers matching the warm cream design
(function () {
  const ICONS = {
    // Category sticker: Default (sky-mint clipboard with pencil)
    clipboard: `
      <svg viewBox="0 0 48 48" class="sticker-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="12" y="11" width="22" height="28" rx="4" fill="#63C2F2" stroke="#2B2724" stroke-width="2.2" stroke-linejoin="round"/>
        <rect x="16" y="16" width="14" height="18" rx="2" fill="#E8F7FE" stroke="#2B2724" stroke-width="1.6"/>
        <rect x="18" y="8" width="10" height="6" rx="2" fill="#F8D26A" stroke="#2B2724" stroke-width="2"/>
        <path d="M19 21h8M19 25.5h8M19 30h5" stroke="#2B2724" stroke-width="1.7" stroke-linecap="round"/>
        <g transform="translate(26, 23) rotate(-32)">
          <rect x="0" y="0" width="6" height="16" rx="1.5" fill="#F4A560" stroke="#2B2724" stroke-width="1.8"/>
          <path d="M0 15l3 5 3-5z" fill="#FCE5B8" stroke="#2B2724" stroke-width="1.6" stroke-linejoin="round"/>
        </g>
      </svg>
    `,

    // Category sticker: Family (cozy burger / food sticker)
    burger: `
      <svg viewBox="0 0 48 48" class="sticker-svg" xmlns="http://www.w3.org/2000/svg">
        <path d="M11 22c0-8 6-12 13-12s13 4 13 12z" fill="#F6B966" stroke="#2B2724" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="19" cy="15.5" r="1.2" fill="#FFF3D4"/>
        <circle cx="25" cy="14" r="1.2" fill="#FFF3D4"/>
        <circle cx="30" cy="16.5" r="1.1" fill="#FFF3D4"/>
        <path d="M9.5 23.5c2 2 4-2 6 0s4-2 6 0 4-2 6 0 4-2 6 0 3.5-2 5 0" fill="none" stroke="#6AC06A" stroke-width="3.6" stroke-linecap="round"/>
        <rect x="10.5" y="25.5" width="27" height="5.5" rx="2.7" fill="#A96547" stroke="#2B2724" stroke-width="2"/>
        <path d="M12 24.5h24l-3 4.5-4-2-4 3-5-3-4 2z" fill="#FFD45F" stroke="#2B2724" stroke-width="1.4" stroke-linejoin="round"/>
        <rect x="11.5" y="31" width="25" height="6.5" rx="3.2" fill="#F6B966" stroke="#2B2724" stroke-width="2.2"/>
      </svg>
    `,

    // Category sticker: Study (cute blue backpack)
    backpack: `
      <svg viewBox="0 0 48 48" class="sticker-svg" xmlns="http://www.w3.org/2000/svg">
        <path d="M19 13c0-4 2.5-5.5 5-5.5s5 1.5 5 5.5" fill="none" stroke="#2B2724" stroke-width="2.2" stroke-linecap="round"/>
        <rect x="12" y="13" width="24" height="26" rx="8" fill="#77A7DF" stroke="#2B2724" stroke-width="2.2"/>
        <path d="M13 21c4-4 18-4 22 0" fill="none" stroke="#2B2724" stroke-width="2"/>
        <rect x="16" y="26" width="16" height="10" rx="3.5" fill="#9AC1EC" stroke="#2B2724" stroke-width="1.9"/>
        <path d="M19 29.5h10" stroke="#2B2724" stroke-width="1.8" stroke-linecap="round"/>
        <rect x="9" y="25" width="4" height="10" rx="2" fill="#5D8CC4" stroke="#2B2724" stroke-width="1.8"/>
        <rect x="35" y="25" width="4" height="10" rx="2" fill="#5D8CC4" stroke="#2B2724" stroke-width="1.8"/>
      </svg>
    `,

    // Category sticker: Pet / Personal (cute lavender bunny/buddy reading)
    pet: `
      <svg viewBox="0 0 48 48" class="sticker-svg" xmlns="http://www.w3.org/2000/svg">
        <path d="M15 21c-2-8 1-13 5-12 2 1 3 5 3 9" fill="#B699E8" stroke="#2B2724" stroke-width="2" stroke-linejoin="round"/>
        <path d="M33 21c2-8-1-13-5-12-2 1-3 5-3 9" fill="#B699E8" stroke="#2B2724" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="24" cy="25" r="11.5" fill="#FDE6DA" stroke="#2B2724" stroke-width="2.2"/>
        <path d="M13 22c2-7 19-7 22 0" fill="#B699E8" stroke="#2B2724" stroke-width="2"/>
        <circle cx="20" cy="25.5" r="1.6" fill="#2B2724"/>
        <circle cx="28" cy="25.5" r="1.6" fill="#2B2724"/>
        <ellipse cx="16.5" cy="28.2" rx="2.3" ry="1.3" fill="#F19898" opacity="0.7"/>
        <ellipse cx="31.5" cy="28.2" rx="2.3" ry="1.3" fill="#F19898" opacity="0.7"/>
        <path d="M22 29c1 1.4 3 1.4 4 0" fill="none" stroke="#2B2724" stroke-width="1.7" stroke-linecap="round"/>
        <rect x="16" y="34" width="16" height="6" rx="3" fill="#F3B8D3" stroke="#2B2724" stroke-width="1.9"/>
      </svg>
    `,

    // Category sticker: Health (heart + little pulse / apple vibe)
    heart: `
      <svg viewBox="0 0 48 48" class="sticker-svg" xmlns="http://www.w3.org/2000/svg">
        <path d="M24 39s-13-7.5-13-17.5C11 16 15.2 12 20 12c2.5 0 4 1.5 4 3 0-1.5 1.5-3 4-3 4.8 0 9 4 9 9.5C37 31.5 24 39 24 39z" fill="#EC6F7A" stroke="#2B2724" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M16 24h4l2.2-5 3.6 9.5 2.2-4.5H32" fill="none" stroke="#FFF8F0" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="17.5" cy="17.5" r="1.8" fill="#FFB8BF" opacity="0.85"/>
      </svg>
    `,

    // Floating red pencil sticker
    pencil: `
      <svg viewBox="0 0 44 44" class="sticker-svg" xmlns="http://www.w3.org/2000/svg">
        <g transform="translate(22 22) rotate(42) translate(-22 -22)">
          <rect x="16" y="6" width="12" height="6" rx="2.5" fill="#F4C7C3" stroke="#2B2724" stroke-width="2.2"/>
          <rect x="16" y="11" width="12" height="20" fill="#DE5E57" stroke="#2B2724" stroke-width="2.2"/>
          <path d="M20 12v18M24 12v18" stroke="#9B3833" stroke-width="1.3" opacity="0.6"/>
          <path d="M16 31h12l-6 9z" fill="#F9DFBA" stroke="#2B2724" stroke-width="2.2" stroke-linejoin="round"/>
          <path d="M20.2 37.2h3.6L22 40z" fill="#2B2724"/>
        </g>
      </svg>
    `,

    // Bottom Dock Stickers
    dockHabits: `
      <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 30V18" stroke="#2B2724" stroke-width="2.3" stroke-linecap="round"/>
        <path d="M18 20c-6 0-10-4-10-9 5 0 9.5 2.5 10 9z" fill="#8CD46B" stroke="#2B2724" stroke-width="2" stroke-linejoin="round"/>
        <path d="M18 18c6 0 10-4.5 10-9.5-5.5 0-9.5 3-10 9.5z" fill="#68BC58" stroke="#2B2724" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="18" cy="30.5" rx="7" ry="2.2" fill="#E6C399" stroke="#2B2724" stroke-width="1.6"/>
      </svg>
    `,
    dockTasks: `
      <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
        <rect x="7" y="6" width="20" height="24" rx="4" fill="#F6C869" stroke="#2B2724" stroke-width="2.1"/>
        <rect x="11" y="10" width="12" height="16" rx="1.8" fill="#FFF7E2" stroke="#2B2724" stroke-width="1.4"/>
        <path d="M13.5 14.5h7M13.5 18.5h7M13.5 22.5h4.5" stroke="#2B2724" stroke-width="1.6" stroke-linecap="round"/>
        <rect x="5" y="10" width="4" height="2.4" rx="1.2" fill="#2B2724"/>
        <rect x="5" y="16.5" width="4" height="2.4" rx="1.2" fill="#2B2724"/>
        <rect x="5" y="23" width="4" height="2.4" rx="1.2" fill="#2B2724"/>
      </svg>
    `,
    dockCalendar: `
      <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
        <rect x="6" y="8" width="24" height="22" rx="4.5" fill="#FFFFFF" stroke="#2B2724" stroke-width="2.1"/>
        <path d="M6 14.5h24" stroke="#2B2724" stroke-width="2"/>
        <path d="M6 12.5A4.5 4.5 0 0 1 10.5 8h15A4.5 4.5 0 0 1 30 12.5v2H6z" fill="#7FB4F2"/>
        <path d="M12.5 5.5v4.5M23.5 5.5v4.5" stroke="#2B2724" stroke-width="2.2" stroke-linecap="round"/>
        <text x="18" y="25.5" text-anchor="middle" font-family="Nunito, sans-serif" font-size="11" font-weight="800" fill="#2B2724" id="dockCalDay">28</text>
      </svg>
    `,
    dockStats: `
      <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
        <rect x="6" y="9" width="24" height="21" rx="4" fill="#63A2E5" stroke="#2B2724" stroke-width="2.1"/>
        <circle cx="18" cy="19.5" r="7.5" fill="#FFF7E6" stroke="#2B2724" stroke-width="1.8"/>
        <path d="M18 19.5V12a7.5 7.5 0 0 1 7.2 5.4z" fill="#F2946C" stroke="#2B2724" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M18 19.5l-6.2 4.2a7.5 7.5 0 0 0 13.4-6.3z" fill="#F8D264" stroke="#2B2724" stroke-width="1.4" stroke-linejoin="round"/>
      </svg>
    `,
    dockFocus: `
      <svg viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
        <path d="M10 15l-2-7 7 3.5M26 15l2-7-7 3.5" fill="#EA9B67" stroke="#2B2724" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="18" cy="20" r="10.5" fill="#F8ECE1" stroke="#2B2724" stroke-width="2.1"/>
        <path d="M9 17c3-5 15-5 18 0" fill="#6E82B3" stroke="#2B2724" stroke-width="1.8"/>
        <circle cx="14.5" cy="20.5" r="1.5" fill="#2B2724"/>
        <circle cx="21.5" cy="20.5" r="1.5" fill="#2B2724"/>
        <ellipse cx="11.5" cy="23" rx="2" ry="1.2" fill="#F29696" opacity="0.7"/>
        <ellipse cx="24.5" cy="23" rx="2" ry="1.2" fill="#F29696" opacity="0.7"/>
        <path d="M16 23.5c1 1.3 3 1.3 4 0" fill="none" stroke="#2B2724" stroke-width="1.6" stroke-linecap="round"/>
      </svg>
    `,

    // Empty state cozy notebook illustration
    emptyNote: `
      <svg viewBox="0 0 96 84" class="sticker-svg" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="48" cy="74" rx="26" ry="5.5" fill="#EFE6D6"/>
        <rect x="24" y="14" width="48" height="56" rx="11" fill="#FCEFD5" stroke="#2B2724" stroke-width="2.4"/>
        <rect x="33" y="8" width="30" height="11" rx="4.5" fill="#BCEBE5" stroke="#2B2724" stroke-width="2.2"/>
        <path d="M35 32h26M35 42h20M35 52h14" stroke="#CBBCA5" stroke-width="3" stroke-linecap="round"/>
        <circle cx="42" cy="60" r="2.2" fill="#2B2724"/>
        <circle cx="54" cy="60" r="2.2" fill="#2B2724"/>
        <path d="M45 64c1.8 2 4.2 2 6 0" fill="none" stroke="#2B2724" stroke-width="2" stroke-linecap="round"/>
        <path d="M76 18l2.5 5 5 2.5-5 2.5L76 33l-2.5-5-5-2.5 5-2.5z" fill="#F6C869" stroke="#2B2724" stroke-width="1.5" stroke-linejoin="round"/>
      </svg>
    `,

    // Weekly Activity Log Mood Stickers (from original Habits screen)
    moodOnion: `
      <svg viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg">
        <path d="M19 8.5c-2.2-3.5-5.5-4.5-6.5-2.2 1.2 2.2 3.2 3.5 4.2 4.5" fill="#7AC753" stroke="#2B2724" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M19 8.5c2.2-3.5 5.5-4.5 6.5-2.2-1.2 2.2-3.2 3.5-4.2 4.5" fill="#5FAA41" stroke="#2B2724" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="M19 9c7.5 3.2 12 9.2 11 16-1 6-5.2 9.2-11 9.2S9 31 8 25c-1-6.8 3.5-12.8 11-16z" fill="#FFB86B" stroke="#2B2724" stroke-width="1.8" stroke-linejoin="round"/>
        <circle cx="15.2" cy="21" r="1.6" fill="#2B2724"/>
        <circle cx="22.8" cy="21" r="1.6" fill="#2B2724"/>
        <ellipse cx="12.2" cy="24" rx="2.1" ry="1.2" fill="#EC6E5E" opacity="0.55"/>
        <ellipse cx="25.8" cy="24" rx="2.1" ry="1.2" fill="#EC6E5E" opacity="0.55"/>
        <path d="M15.8 25c1.6 1.8 4.8 1.8 6.4 0" fill="none" stroke="#2B2724" stroke-width="1.7" stroke-linecap="round"/>
      </svg>
    `,
    moodHappy: `
      <svg viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg">
        <circle cx="19" cy="19" r="14" fill="#77D272" stroke="#2B2724" stroke-width="1.8"/>
        <circle cx="14.2" cy="17" r="1.7" fill="#2B2724"/>
        <circle cx="23.8" cy="17" r="1.7" fill="#2B2724"/>
        <path d="M13.5 22c2.2 3.5 8.8 3.5 11 0" fill="none" stroke="#2B2724" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `,
    moodCalm: `
      <svg viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg">
        <circle cx="19" cy="19" r="14" fill="#FFD55E" stroke="#2B2724" stroke-width="1.8"/>
        <circle cx="14.2" cy="17" r="1.7" fill="#2B2724"/>
        <circle cx="23.8" cy="17" r="1.7" fill="#2B2724"/>
        <circle cx="19" cy="23.2" r="2.2" fill="#2B2724"/>
      </svg>
    `,
    moodMeh: `
      <svg viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg">
        <circle cx="19" cy="19" r="14" fill="#E3DDD2" stroke="#2B2724" stroke-width="1.6"/>
        <path d="M13 17.5h3M22 17.5h3" stroke="#2B2724" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M14.5 23.8h9" stroke="#2B2724" stroke-width="1.8" stroke-linecap="round"/>
      </svg>
    `,
    moodEmpty: `
      <svg viewBox="0 0 38 38" xmlns="http://www.w3.org/2000/svg">
        <circle cx="19" cy="19" r="13" fill="rgba(255,255,255,0.65)" stroke="#B6C4A4" stroke-width="1.8" stroke-dasharray="3.2 2.8"/>
      </svg>
    `,

    // Remember section: cozy spiral notebook sticker with heart badge
    notebook: `
      <svg viewBox="0 0 48 48" class="sticker-svg" xmlns="http://www.w3.org/2000/svg">
        <rect x="10" y="7" width="28" height="33" rx="5" fill="#FFF3D6" stroke="#2B2724" stroke-width="2.2"/>
        <path d="M17 7v33" stroke="#2B2724" stroke-width="1.8"/>
        <rect x="7.5" y="12" width="6" height="4.4" rx="1.8" fill="#F39DAE" stroke="#2B2724" stroke-width="1.6"/>
        <rect x="7.5" y="21" width="6" height="4.4" rx="1.8" fill="#F39DAE" stroke="#2B2724" stroke-width="1.6"/>
        <rect x="7.5" y="30" width="6" height="4.4" rx="1.8" fill="#F39DAE" stroke="#2B2724" stroke-width="1.6"/>
        <path d="M23 25h9M23 29.5h9M23 34h6" stroke="#CBBCA5" stroke-width="2.4" stroke-linecap="round"/>
        <g transform="translate(31 5)">
          <circle cx="7" cy="7" r="7" fill="#FFFFFF" stroke="#2B2724" stroke-width="1.8"/>
          <path d="M7 11.2S2.6 8.2 2.6 5.2C2.6 3.7 3.7 2.6 5.1 2.6c.8 0 1.4.4 1.9 1 .5-.6 1.1-1 1.9-1 1.4 0 2.5 1.1 2.5 2.6 0 3-4.4 6-4.4 6z" fill="#EC6F7A" stroke="#2B2724" stroke-width="1.3" stroke-linejoin="round"/>
        </g>
      </svg>
    `,

    // Remember UI icons
    homeHouse: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3.5 11.5 12 4l8.5 7.5"/>
        <path d="M6 10.5V20h12v-9.5"/>
        <path d="M10 20v-5.5h4V20"/>
      </svg>
    `,
    search: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
        <circle cx="10.5" cy="10.5" r="6.2"/>
        <path d="M15.2 15.2 20 20"/>
      </svg>
    `,
    calendarFilter: `
      <svg viewBox="0 0 24 24" fill="none" stroke="#2B2724" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3.5" y="5" width="17" height="15.5" rx="3.2"/>
        <path d="M3.5 9.5h17"/>
        <path d="M8 3v4M16 3v4"/>
        <circle cx="12" cy="15" r="2.1" fill="#F2B84B" stroke="none"/>
      </svg>
    `,
    sortArrows: `
      <svg viewBox="0 0 24 24" fill="none" stroke="#2B2724" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M7 4v13"/>
        <path d="M7 17l-3-3M7 17l3-3"/>
        <path d="M17 20V7"/>
        <path d="M17 7l-3 3M17 7l3 3"/>
      </svg>
    `,
    pinIcon: `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 21s-6.5-5.4-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21z"/>
        <circle cx="12" cy="10.3" r="2.3" fill="currentColor" stroke="none"/>
      </svg>
    `
  };

  window.COZY_ICONS = ICONS;
})();
