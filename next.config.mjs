const config = {
  devIndicators: false,
  // Old addresses from earlier today, so links and QR codes keep working.
  redirects: async () => ["/demo", "/phone"].map((source) => ({ source, destination: "/", permanent: false })),
};
export default config;
