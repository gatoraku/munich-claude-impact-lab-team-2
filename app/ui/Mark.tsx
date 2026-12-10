/** The logo: shown, covered by a partner, still open. Put the product name beside it. */
export const Mark = ({ width = 26 }: { width?: number }) => (
  <svg width={width} viewBox="0 0 26 14" aria-hidden="true" style={{ flex: "none" }}>
    <rect width="7" height="14" rx="2" fill="#1F6F43" /><rect x="9.5" width="7" height="14" rx="2" fill="#1F3F8F" /><rect x="20" y="1" width="5" height="12" rx="1" fill="none" stroke="#8C93A3" strokeWidth="2" />
  </svg>
);
