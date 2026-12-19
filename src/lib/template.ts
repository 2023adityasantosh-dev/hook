import type { Data, List, Op, Row, Tpl } from './types';

/** Hook's real onboarding steps, from the requirements document. */
export const TEMPLATE: Tpl[] = ([
  ['Onboard creator, create WhatsApp group, send confirmation email', 'Prajkta', 1],
  ['Design exclusive announcement post', 'Pranav', 2],
  ['Publish exclusive post and record the link', 'Sai', 2],
  ['Collect media kit information', 'Ashish', 4],
  ['Prepare and send media kit', 'Pranav', 4],
] as const).map(([n, o, days], i) => ({ id: `step-${i + 1}`, n, o, days, ord: i }));

/** Turns whole lists into changes that can be saved. */
export const asOps = (d: Partial<Data>): Op[] => (Object.keys(d) as List[]).flatMap((list) => (d[list] as Row[]).map((row) => ({ list, id: row.id, row })));
