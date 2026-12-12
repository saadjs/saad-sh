const paths = {
  game: "M8 6h8c3 0 4 2.3 4.6 5.4l1 5.2c.5 3.5-2.6 4.6-4.4 2.2L15 16H9l-2.2 2.8c-1.8 2.4-4.9 1.3-4.4-2.2l1-5.2C4 8.3 5 6 8 6ZM8 9v4m-2-2h4m5 1h.05M17 10h.05",
  site: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20M12 2c5.6 4.5 5.6 15.5 0 20-5.6-4.5-5.6-15.5 0-20Z",
  film: "M3 5h18v14H3ZM7 5v14M17 5v14M3 10h4m-4 4h4m10-4h4m-4 4h4",
  index:
    "M3.5 3.5h6.3v6.3H3.5zM14.2 3.5h6.3v6.3h-6.3zM3.5 14.2h6.3v6.3H3.5zM14.2 14.2h6.3v6.3h-6.3z",
  left: "M20 12H4m7 7-7-7 7-7",
  right: "M4 12h16m-7-7 7 7-7 7",
  play: "M6.4 4.8c0-1.1 1-1.6 1.9-1L20 11a1.15 1.15 0 0 1 0 2L8.3 20.2c-.9.6-1.9.1-1.9-1z",
};

export function Mark({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "play" ? 0 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
