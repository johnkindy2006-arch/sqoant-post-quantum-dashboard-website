export interface Section {
  id: string;
  name: string;
}
export interface PageInfo {
  path: string;
  name: string;
  title: string;
  /** In page order. Each id must exist on the page. */
  sections: Section[];
}

const s = (id: string, name: string): Section => ({ id, name });

export const pages: PageInfo[] = [
  { path: '/', name: 'Home', title: 'Sqoant: Solana’s post-quantum countdown', sections: [s('countdown', 'Countdown'), s('now', 'Right now'), s('scale', 'The size gap'), s('road', 'Roadmap'), s('explore', 'Explore')] },
  { path: '/activity', name: 'Activity', title: 'Post-quantum activity | Sqoant', sections: [s('blocks', 'Live blocks'), s('history', 'Last 12 hours'), s('use', 'Signature use'), s('sizes', 'Sizes'), s('fit', 'Will it fit?')] },
  { path: '/wallet', name: 'Wallet', title: 'Backup-key wallet check | Sqoant', sections: [s('check', 'Check'), s('how', 'How it works'), s('registry', 'Registry status'), s('safety', 'Stay safe')] },
  { path: '/coins', name: 'Coins', title: 'Coins with a post-quantum seal | Sqoant', sections: [s('list', 'Sealed coins'), s('means', 'What a seal proves'), s('pads', 'Launchpads')] },
  { path: '/token', name: 'Token', title: 'Sqoant token | Sqoant', sections: [s('mint', 'Official address'), s('terms', 'What it is not'), s('verify', 'Spot a fake')] },
  { path: '/about', name: 'About', title: 'Post-quantum signatures explained | Sqoant', sections: [s('basics', 'Basics'), s('try', 'Try it'), s('schemes', 'Schemes'), s('timeline', 'Timeline'), s('questions', 'Questions'), s('sources', 'Sources')] },
];

export const pageIndex = (pathname: string) => pages.findIndex((p) => p.path === (pathname.replace(/\/+$/, '') || '/'));
