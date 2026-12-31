export const pages = [
  { path: '/', name: 'Home', title: 'Sqoant: Solana’s post-quantum countdown' },
  { path: '/activity', name: 'Activity', title: 'Post-quantum activity | Sqoant' },
  { path: '/wallet', name: 'Wallet', title: 'Backup-key wallet check | Sqoant' },
  { path: '/token', name: 'Token', title: 'Sqoant token | Sqoant' },
  { path: '/about', name: 'About', title: 'Post-quantum signatures explained | Sqoant' },
] as const;

export const pageIndex = (pathname: string) => pages.findIndex((p) => p.path === (pathname.replace(/\/+$/, '') || '/'));
