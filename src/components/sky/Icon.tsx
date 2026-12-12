const paths = {
  muted: "M3 9h4l5-4v14l-5-4H3ZM16 9.5l5 5m0-5-5 5",
  moon: "M20.6 14.1A9.1 9.1 0 0 1 9.9 3.4a9.1 9.1 0 1 0 10.7 10.7Z",
  sun: "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 0-10 0 5 5 0 0 0 10 0Z",
  arrow: "M5 19 19 5M6 5h13v13",
  shapes:
    "M7 9.5l5-7.5 5 7.5zM2.5 13.5h7.8v7.8H2.5zM21.8 17.4a4.1 4.1 0 1 1-8.2 0 4.1 4.1 0 0 1 8.2 0z",
  type: "M4 7V4h16v3M12 4v16M8 20h8",
  shuffle:
    "M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3.6-1.5 5.1-3.6M14 9.4C15.6 7.4 17 6 19 6h2m-3-3 3 3-3 3",
  reset: "M3.5 10a8.6 8.6 0 1 1 .8 6.2M3.5 4.5V10h5.6",
  camera:
    "M2 9a2 2 0 0 1 2-2h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9.3 9a2.7 2.7 0 1 1 4.5 2.1c-1.1.9-1.8 1.1-1.8 2.9m0 3v.25",
  close: "M6 6l12 12M6 18 18 6",
  check: "m4 12 5 5 11-11",
  share: "M5 10H3v11h18V10h-2M12 15V2m-5 5 5-5 5 5",
  download: "M4 16v4h16v-4M12 3v12M6.5 9.5 12 15l5.5-5.5",
  link: "m10 14 4-4m-3-3 2.5-2.5a4.24 4.24 0 0 1 6 6L17 13m-4 4-2.5 2.5a4.24 4.24 0 0 1-6-6L7 11",
  pause: "M8 5v14M16 5v14",
  play: "M6 3.8v16.4L20 12Z",
  pen: "M15 5 19 9M5 15 17 3Q18 2 19 3L21 5Q22 6 21 7L9 19 3 21Z",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name }: { name: SymbolName }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function SwiftMark() {
  return (
    <svg width="39" height="34" viewBox="0 0 42 36" fill="currentColor" aria-hidden="true">
      <path d="M.4 4c6.7.6 13.8 3.7 19.3 9.5L17 17.7C11 11.5 7 8.6.4 4Z" />
      <path d="M1 34c13-6.5 14.7-14.2 20.6-21C27 6.7 34 2.8 42 .7c-7.8 5.8-10.4 10.7-15 17.2 4.5-2.5 7.6-3 10.3-.9l4.4.8-5.5 1.6c-4.2 4.9-8.1 6.6-15 7l-10 9.2 3.2-7.5L1 34Z" />
    </svg>
  );
}
