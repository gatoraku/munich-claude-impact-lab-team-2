/** Our mark: a star with a check, for a grant that was really checked. Decorative: the name stands beside it. */
export const Logo = ({ size = 40 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false" style={{ display: "block", flex: "none" }}>
    <rect width="40" height="40" rx="11" fill="#2F556E" /><polygon points="20.00,9.60 23.59,15.86 30.65,17.34 25.80,22.69 26.58,29.86 20.00,26.90 13.42,29.86 14.20,22.69 9.35,17.34 16.41,15.86" fill="#fff" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" /><path d="m15.2 20.9 3.4 3.4 6.4-6.9" fill="none" stroke="#2F556E" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
