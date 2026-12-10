// So `bun run typecheck` also works in a fresh copy, before Next.js has run once.
declare module "*.module.css" { const classes: Record<string, string>; export default classes; }
