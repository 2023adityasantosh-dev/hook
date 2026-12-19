export const FOUNDERS = ['Prajkta', 'Keshav'];
export const PEOPLE: Record<string, { ini: string; role: string; hue: string }> = {
  Prajkta: { ini: 'PW', role: 'Co-founder, CBO', hue: '#d9480f' },
  Keshav: { ini: 'K', role: 'Co-founder, CEO', hue: '#2b8a3e' },
  Sai: { ini: 'S', role: 'COO', hue: '#9c6f19' },
  Ashish: { ini: 'A', role: 'Business Outreach', hue: '#c2255c' },
  Pranav: { ini: 'P', role: 'Graphics', hue: '#0c8599' },
};
export const TEAM = Object.keys(PEOPLE);
export const STATUS: Record<string, [string, string]> = {
  todo: ['Not started', ''], progress: ['In progress', 'progress'], blocked: ['Blocked', 'blocked'],
  review: ['Submitted for review', 'review'], changes: ['Changes requested', 'changes'], done: ['Approved', 'done'],
};
export const ECATS = ['Software', 'Salaries', 'Freelancers', 'Operations', 'Miscellaneous'];
export const LEAD_STAGES = ['New', 'Contacted', 'In talks', 'Won', 'Lost'];
export const CAMP_STAGES = ['Enquiry', 'Shortlisting', 'Negotiation', 'Execution', 'Content review', 'Invoiced'];
export const BRAND_STATUS = ['Prospect', 'Enquiry', 'In discussion', 'Negotiation', 'Confirmed'];
export const CREATOR_TYPES = ['Exclusive', 'Network', 'UGC'];
export const CREATOR_STATUS = ['Prospect', 'Onboarding', 'Active', 'Left'];
/** Hook's usual commission, from the team's Brand Collabs sheet (₹1,67,600 on ₹8,38,000). */
export const COMMISSION = 20;
export const SITE = 'https://hookmgmt.in';

const HUES = ['#e8590c', '#5c940d', '#a61e4d', '#087f5b', '#b08900', '#862e9c'];
export const hue = (n: string) => PEOPLE[n]?.hue || HUES[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
export const initials = (n: string) => PEOPLE[n]?.ini || n[0]?.toUpperCase() || '?';

/** The sidebar. Each address is its own page, so links, bookmarks and the back button work. */
export const NAV: ([string, string, string] | 0)[] = [
  ['/', 'Overview', 'home'], ['/tasks', 'Tasks', 'list'], ['/calendar', 'Calendar', 'cal'], ['/inbox', 'Inbox', 'mail'], 0,
  ['/deals', 'Deals', 'deal'], ['/expenses', 'Expenses', 'wallet'], ['/sales', 'Sales', 'flag'], 0,
  ['/creators', 'Creators', 'star'], ['/brands', 'Brands', 'brand'], ['/campaigns', 'Campaigns', 'camp'], ['/workflows', 'Workflows', 'flow'], 0,
  ['/team', 'Team', 'team'], ['/reports', 'Reports', 'report'], ['/settings', 'Settings', 'gear'],
];
