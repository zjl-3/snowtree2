(function () {
  'use strict';

  const ICONS = {
    crystalBolt: `
      <path d="M12 2.7 19 8l-7 13.3L5 8l7-5.3Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M12 2.7 19 8l-7 13.3L5 8l7-5.3ZM5 8h14M9 8l3-5.3L15 8l-3 13.3L9 8Z"/>
      <path d="m13.2 6.4-1.7 4h2.8l-3.5 5 1-3.8h-2.6l4-5.2Z" fill="currentColor" stroke="none"/>`,
    sunBurst: `
      <circle cx="12" cy="12" r="4.1" fill="currentColor" fill-opacity=".22"/>
      <circle cx="12" cy="12" r="3.5"/>
      <path d="M12 2.3v2.4M12 19.3v2.4M2.3 12h2.4M19.3 12h2.4M5.1 5.1l1.7 1.7M17.2 17.2l1.7 1.7M18.9 5.1l-1.7 1.7M6.8 17.2l-1.7 1.7"/>
      <path d="m12 6.9.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7.7-1.7Z" fill="currentColor" stroke="none"/>`,
    paperWing: `
      <path d="M3 17.3 20.8 5.5l-5.6 13-4.4-4.1L3 17.3Z" fill="currentColor" fill-opacity=".18"/>
      <path d="M3 17.3 20.8 5.5l-5.6 13-4.4-4.1L3 17.3ZM20.8 5.5 9.4 15.5l1.4 3"/>
      <path d="M5.2 9.3c2.1.1 3.7.9 4.8 2.4" opacity=".55"/>
      <path d="M7.2 13.2c1.4-.1 2.5.2 3.5 1" opacity=".55"/>`,
    clover: `
      <path d="M12 11.7C8.2 8.6 7.7 6.1 9 4.8c1.3-1.3 3.1-.5 3 2.1.1-2.6 1.9-3.4 3.2-2.1 1.3 1.3.8 3.8-3 6.9Z" fill="currentColor" fill-opacity=".2"/>
      <path d="M12 11.7C8.2 8.6 7.7 6.1 9 4.8c1.3-1.3 3.1-.5 3 2.1.1-2.6 1.9-3.4 3.2-2.1 1.3 1.3.8 3.8-3 6.9ZM12 11.7c3.8-3.1 6.3-3.6 7.6-2.3 1.3 1.3.5 3.1-2.1 3 2.6.1 3.4 1.9 2.1 3.2-1.3 1.3-3.8.8-7.6-3.9ZM12 11.7c-3.8 3.1-6.3 3.6-7.6 2.3-1.3-1.3-.5-3.1 2.1-3-2.6-.1-3.4-1.9-2.1-3.2 1.3-1.3 3.8-.8 7.6 3.9Z"/>
      <path d="M12 12c.4 3.7-.2 6.5-2.2 8.8M12.2 13.4c1.9 1.6 3.2 3.6 3.6 6.5" />`,
    gemCoin: `
      <circle cx="12" cy="12" r="8.8" fill="currentColor" fill-opacity=".16"/>
      <circle cx="12" cy="12" r="8.8"/>
      <path d="m12 6.3 3.9 3-1.5 5.8h-4.8l-1.5-5.8 3.9-3ZM8.1 9.3h7.8M12 6.3l-2.4 8.8M12 6.3l2.4 8.8"/>
      <path d="m12 8.2.8 1.6 1.8.3-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.3.8-1.6Z" fill="currentColor" stroke="none"/>`,
    gamepad: `
      <path d="M7.2 8.3h9.6c2.2 0 4.1 4 3.7 7.1-.3 2.2-2.4 2.9-4.1 1.2l-1.2-1.2H8.8l-1.2 1.2c-1.7 1.7-3.8 1-4.1-1.2-.4-3.1 1.5-7.1 3.7-7.1Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M7.2 8.3h9.6c2.2 0 4.1 4 3.7 7.1-.3 2.2-2.4 2.9-4.1 1.2l-1.2-1.2H8.8l-1.2 1.2c-1.7 1.7-3.8 1-4.1-1.2-.4-3.1 1.5-7.1 3.7-7.1Z"/>
      <path d="M7.3 10.8v4M5.3 12.8h4"/><circle cx="16.1" cy="11.6" r=".8" fill="currentColor" stroke="none"/><circle cx="18" cy="13.6" r=".8" fill="currentColor" stroke="none"/>`,
    openBook: `
      <path d="M3.3 6.5c3.2-.9 6-.4 8.7 1.4v11c-2.7-1.8-5.5-2.3-8.7-1.4v-11ZM20.7 6.5c-3.2-.9-6-.4-8.7 1.4v11c2.7-1.8 5.5-2.3 8.7-1.4v-11Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M3.3 6.5c3.2-.9 6-.4 8.7 1.4v11c-2.7-1.8-5.5-2.3-8.7-1.4v-11ZM20.7 6.5c-3.2-.9-6-.4-8.7 1.4v11c2.7-1.8 5.5-2.3 8.7-1.4v-11ZM12 7.9v11"/>
      <path d="M6 9.5c1.2-.1 2.2.1 3.3.7M6 12.3c1.2-.1 2.2.1 3.3.7M14.7 10.2c1.1-.6 2.1-.8 3.3-.7M14.7 13c1.1-.6 2.1-.8 3.3-.7" opacity=".65"/>`,
    bicycle: `
      <circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/>
      <path d="m6 16 4.2-7h4.5l3.3 7M10.2 9l2.8 7H6M14.7 9l1.2-2.7h2"/>
      <circle cx="10.2" cy="9" r=".8" fill="currentColor" stroke="none"/>`,
    ball: `
      <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".18"/>
      <circle cx="12" cy="12" r="9"/>
      <path d="M3.4 10.4c4 .8 7.6 3.2 10.5 7.8M8.8 3.8c1.1 4.2 4.4 8 9.2 10.2M14.2 3.4c-1.4 4.4-1.3 8.5.1 12.1M4.5 14.7c3.8-1.7 9.6-1.8 14.5-1.1"/>`,
    moonCloud: `
      <path d="M16.7 4.3a7.9 7.9 0 1 0 3 11.7 6.9 6.9 0 0 1-3-11.7Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M16.7 4.3a7.9 7.9 0 1 0 3 11.7 6.9 6.9 0 0 1-3-11.7Z"/>
      <path d="M7 18.6h10.1a2.6 2.6 0 0 0 .3-5.2 4.1 4.1 0 0 0-7.9-.4A2.9 2.9 0 0 0 7 18.6Z" fill="currentColor" fill-opacity=".2"/>`,
    cat: `
      <path d="m5.2 9.1 1.1-4.7 4 2.5a8 8 0 0 1 3.4 0l4-2.5 1.1 4.7a8.4 8.4 0 0 1 1.1 5.8c-.8 4-3.5 6-7.9 6s-7.1-2-7.9-6a8.4 8.4 0 0 1 1.1-5.8Z" fill="currentColor" fill-opacity=".16"/>
      <path d="m5.2 9.1 1.1-4.7 4 2.5a8 8 0 0 1 3.4 0l4-2.5 1.1 4.7a8.4 8.4 0 0 1 1.1 5.8c-.8 4-3.5 6-7.9 6s-7.1-2-7.9-6a8.4 8.4 0 0 1 1.1-5.8Z"/>
      <path d="M8.2 11.8h.1M15.7 11.8h.1M12 13.1l-1 .8 1 1 1-1-1-.8ZM4.2 13.4l3 .5M4.4 16.1l3-1M19.8 13.4l-3 .5M19.6 16.1l-3-1" stroke-width="2" stroke-linecap="round"/>`,
    penguin: `
      <path d="M7.1 8.2C5.5 10.2 5 13.2 5.3 16c.3 2.6 2.1 4.4 6.7 4.4s6.4-1.8 6.7-4.4c.3-2.8-.2-5.8-1.8-7.8L9.6 5.5l-2.5 2.7ZM9.6 5.5A2.4 2.4 0 0 1 12 3a2.4 2.4 0 0 1 2.4 2.5" fill="currentColor" fill-opacity=".12"/>
      <path d="M7.1 8.2C5.5 10.2 5 13.2 5.3 16c.3 2.6 2.1 4.4 6.7 4.4s6.4-1.8 6.7-4.4c.3-2.8-.2-5.8-1.8-7.8L9.6 5.5l-2.5 2.7ZM9.6 5.5A2.4 2.4 0 0 1 12 3a2.4 2.4 0 0 1 2.4 2.5"/>
      <path d="M8.2 10.2c.4 2 1.4 3.3 3.8 3.3s3.4-1.3 3.8-3.3c0 6.2-.9 9.8-3.8 9.8s-3.8-3.6-3.8-9.8Z" fill="currentColor" fill-opacity=".35"/>
      <circle cx="10" cy="10" r=".65" fill="currentColor" stroke="none"/><circle cx="14" cy="10" r=".65" fill="currentColor" stroke="none"/>
      <path d="m10.6 11.4 1.4 1 1.4-1" />`,
    flyingFish: `
      <path d="M3.8 12c2.5-4.2 7.3-5.6 12.2-3.4l4.6-2.2-.8 4 1.5 2.6-4.4.3c-3.2 3.7-8.5 4.2-13.1-1.3Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M3.8 12c2.5-4.2 7.3-5.6 12.2-3.4l4.6-2.2-.8 4 1.5 2.6-4.4.3c-3.2 3.7-8.5 4.2-13.1-1.3ZM8.6 9.7c.8-3 2.9-4.4 5.8-4.1-1.4 1.2-2.2 2.6-2.4 4.5M9.2 14c.5 2.2 2 3.5 4.2 4-.9-1.3-1.2-2.8-.8-4.6"/>
      <circle cx="7.7" cy="11.3" r=".75" fill="currentColor" stroke="none"/>
      <path d="M4.8 5.2c1.4.1 2.3.7 2.9 1.7M5.1 7.8c.8 0 1.4.3 1.8.8" opacity=".65"/>`,
    robot: `
      <rect x="5.4" y="7" width="13.2" height="12.5" rx="3.4" fill="currentColor" fill-opacity=".16"/>
      <rect x="5.4" y="7" width="13.2" height="12.5" rx="3.4"/>
      <path d="M12 7V4.6M9.7 4.6h4.6M3.4 11.5v4M20.6 11.5v4"/>
      <circle cx="9.2" cy="12.2" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.8" cy="12.2" r="1.1" fill="currentColor" stroke="none"/>
      <path d="M9.2 16.1h5.6"/>`,
    bear: `
      <circle cx="6.2" cy="6.6" r="2.7" fill="currentColor" fill-opacity=".2"/><circle cx="17.8" cy="6.6" r="2.7" fill="currentColor" fill-opacity=".2"/>
      <circle cx="6.2" cy="6.6" r="2.7"/><circle cx="17.8" cy="6.6" r="2.7"/>
      <path d="M12 5.1c4.2 0 7.7 3.2 7.7 7.8s-3.2 7.7-7.7 7.7-7.7-3.2-7.7-7.8S7.8 5.1 12 5.1Z" fill="currentColor" fill-opacity=".15"/>
      <path d="M12 5.1c4.2 0 7.7 3.2 7.7 7.8s-3.2 7.7-7.7 7.7-7.7-3.2-7.7-7.8S7.8 5.1 12 5.1Z"/>
      <ellipse cx="12" cy="14.3" rx="3" ry="2.4" fill="currentColor" fill-opacity=".28"/>
      <circle cx="9.3" cy="11.2" r=".75" fill="currentColor" stroke="none"/><circle cx="14.7" cy="11.2" r=".75" fill="currentColor" stroke="none"/>
      <path d="m12 13.2-1 .9 1 .9 1-.9-1-.9Z" fill="currentColor" stroke="none"/>`,
    coinStack: `
      <ellipse cx="9.2" cy="17.1" rx="5.6" ry="2.3" fill="currentColor" fill-opacity=".2"/>
      <path d="M3.6 15.8c0-1.2 2.5-2.2 5.6-2.2s5.6 1 5.6 2.2v1.7c0 1.2-2.5 2.2-5.6 2.2s-5.6-1-5.6-2.2v-1.7ZM3.6 12.2c0-1.2 2.5-2.2 5.6-2.2s5.6 1 5.6 2.2v1.8c0 1.2-2.5 2.1-5.6 2.1s-5.6-.9-5.6-2.1v-1.8ZM3.6 8.5c0-1.2 2.5-2.2 5.6-2.2s5.6 1 5.6 2.2v1.8c0 1.2-2.5 2.1-5.6 2.1s-5.6-.9-5.6-2.1V8.5Z"/>
      <ellipse cx="9.2" cy="8.5" rx="5.6" ry="2.2" fill="currentColor" fill-opacity=".28"/>
      <path d="M18.2 4.8v7M14.7 8.3h7" stroke-width="1.8"/><circle cx="18.2" cy="8.3" r="4.3"/>`,
    suitcase: `
      <rect x="4.2" y="7.2" width="15.6" height="12.5" rx="2.4" fill="currentColor" fill-opacity=".16"/>
      <rect x="4.2" y="7.2" width="15.6" height="12.5" rx="2.4"/>
      <path d="M8.2 7.2V5.4c0-1 .7-1.7 1.7-1.7h4.2c1 0 1.7.7 1.7 1.7v1.8M8.1 7.5v11.9M15.9 7.5v11.9M4.6 12h14.8"/>
      <path d="m14 10.2 1.3 2.6 2.8.4-2 2 .5 2.8-2.6-1.4-2.5 1.4.5-2.8-2.1-2 2.9-.4 1.2-2.6Z" fill="currentColor" fill-opacity=".5"/>`,
    keyStar: `
      <circle cx="8.1" cy="9" r="4.7" fill="currentColor" fill-opacity=".16"/>
      <circle cx="8.1" cy="9" r="4.7"/>
      <path d="m10.4 12.4 8.7 8.7M15.7 16.4l2.1-2.1M13.3 14l1.6-1.6M18 18.7l1.8-1.8"/>
      <path d="m8.1 6.1.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3.9-1.8Z" fill="currentColor" stroke="none"/>`,
    heartPulse: `
      <path d="M12 20.1S4.3 15.7 4.3 9.8A4.4 4.4 0 0 1 12 6.9a4.4 4.4 0 0 1 7.7 2.9c0 5.9-7.7 10.3-7.7 10.3Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M12 20.1S4.3 15.7 4.3 9.8A4.4 4.4 0 0 1 12 6.9a4.4 4.4 0 0 1 7.7 2.9c0 5.9-7.7 10.3-7.7 10.3Z"/>
      <path d="M5.5 12.2h3.2l1.5-2.8 2.3 5.2 1.6-2.4h4.3"/>`,
    linkedHearts: `
      <path d="M8.8 16.9S3.7 14 3.7 9.8a3.1 3.1 0 0 1 5.1-2.3 3.1 3.1 0 0 1 5.1 2.3c0 4.2-5.1 7.1-5.1 7.1Z" fill="currentColor" fill-opacity=".18"/>
      <path d="M8.8 16.9S3.7 14 3.7 9.8a3.1 3.1 0 0 1 5.1-2.3 3.1 3.1 0 0 1 5.1 2.3c0 4.2-5.1 7.1-5.1 7.1ZM15.2 20.3s-5.1-2.9-5.1-7.1a3.1 3.1 0 0 1 5.1-2.3 3.1 3.1 0 0 1 5.1 2.3c0 4.2-5.1 7.1-5.1 7.1Z"/>`,
    galaxy: `
      <path d="M12 3.2c2.7 2.6 4 5.2 4 7.8 0 3.1-1.4 5.8-4 8.1-2.6-2.3-4-5-4-8.1 0-2.6 1.3-5.2 4-7.8Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M12 3.2c2.7 2.6 4 5.2 4 7.8 0 3.1-1.4 5.8-4 8.1-2.6-2.3-4-5-4-8.1 0-2.6 1.3-5.2 4-7.8Z"/>
      <ellipse cx="12" cy="12.3" rx="9.3" ry="3.5" transform="rotate(-24 12 12.3)"/>
      <circle cx="12" cy="12.2" r="2.3" fill="currentColor" fill-opacity=".35"/>
      <path d="m18.8 4.5.5 1.3 1.3.5-1.3.5-.5 1.3-.5-1.3-1.3-.5 1.3-.5.5-1.3ZM5.1 17.2l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4.4-1Z" fill="currentColor" stroke="none"/>`,
    bells: `
      <path d="M8.5 5.1c-3.1 1.6-4.6 5.5-3.1 9l1.3 3 8.6-3.8-1.2-3c-1.4-3.6-2.8-6.5-5.6-5.2ZM15.7 7.1c2.4-.9 4.5 2 5 4.6l.5 2.8-5.5 1.1" fill="currentColor" fill-opacity=".15"/>
      <path d="M8.5 5.1c-3.1 1.6-4.6 5.5-3.1 9l1.3 3 8.6-3.8-1.2-3c-1.4-3.6-2.8-6.5-5.6-5.2ZM7.8 17.1c-.1 1.7.8 2.7 2.2 2.5 1.2-.2 1.7-1.2 1.5-2.5M8 5.5c1-1.7 2.7-2.4 4.4-1.7M15.7 7.1c2.4-.9 4.5 2 5 4.6l.5 2.8-5.5 1.1"/>
      <path d="M11.7 4.1c1.8-1.7 4.2-2 5.9-.5-1.9 0-3 .9-3.2 2.7M11.7 4.1c-.2 1.8.3 3 1.7 3.7" />`,
    quirkyOrbit: `
      <circle cx="12" cy="12" r="7.2" fill="currentColor" fill-opacity=".16"/>
      <circle cx="12" cy="12" r="7.2"/>
      <path d="M12 8.3c2.1 0 3.7 1.5 3.7 3.7s-1.5 3.7-3.7 3.7-3.7-1.3-3.7-3.2c0-1.6 1-2.7 2.6-2.7 1.2 0 2 .7 2 1.7 0 .8-.5 1.3-1.3 1.3"/>
      <ellipse cx="12" cy="12" rx="10.2" ry="3.3" transform="rotate(31 12 12)" opacity=".65"/>
      <circle cx="20.5" cy="7.1" r="1.4" fill="currentColor" stroke="none"/>`,
    dreamMoon: `
      <path d="M15.4 3.8a8.5 8.5 0 1 0 4.1 13.6 7.3 7.3 0 0 1-4.1-13.6Z" fill="currentColor" fill-opacity=".16"/>
      <path d="M15.4 3.8a8.5 8.5 0 1 0 4.1 13.6 7.3 7.3 0 0 1-4.1-13.6Z"/>
      <path d="m18 5.2.7 1.7 1.7.7-1.7.7-.7 1.7-.7-1.7-1.7-.7 1.7-.7.7-1.7ZM6.1 17.5l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5.5-1.2ZM5.3 5.6l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4.4-1Z" fill="currentColor" stroke="none"/>`,
    comet: `
      <path d="m9.2 14.8 1.2-3.9 3.9-1.2-8.2-6.1 3.1 9.2 6.1 8.2-1.2-3.9-3.9-1.2-7.4 7.4" fill="currentColor" fill-opacity=".14"/>
      <path d="m20.1 3.9-5.8 5.8-2.7.8 1.2-3.9 3.1-3.1-3.9 1.2-1.2 3.9-3.9 1.2-7.4 7.4 3.1 3.1 7.4-7.4 3.9-1.2 1.2-3.9 3.9-1.2-2.7-2.7Z" transform="translate(.4 .4)"/>
      <path d="M4.1 19.9 9 15M3.4 15.4l3-3M8.6 20.6l3-3"/>`
  };

  function get(name, extraClass) {
    const body = ICONS[name] || '';
    const cls = extraClass ? ` class="${extraClass}"` : '';
    return `<svg${cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  }

  window.SnowIcons = { get };
})();
