import { test } from '@playwright/test';
import { renderPage } from '../../render';
const boards: [string, number, number][] = [['Pers-1-Roster',1440,1720],['Pers-2-LOAs',1440,1140],['Pers-3-LOA-detail',1440,1260],['Pers-4-Discharges',1440,940],['Pers-5-Discharge-detail',1440,1260],['Pers-7-Reinstate-request',1440,940],['Pers-8-Reinstate-requested',1440,940],['Pers-9-LOAs-no-matches',1440,900],['Pers-10-LOAs-next-op',1440,1280],['Pers-11-LOAs-next-training',1440,1280],['Pers-12-LOAs-date',1440,1280],['Pers-13-New-LOA-filled',1440,900],['Pers-14-New-LOA-late',1440,900],['Pers-15-New-LOA-invalid',1440,900],['Mobile-19-Phone-Roster',375,2960],['Mobile-20-Phone-LOAs',375,1260],['Mobile-32-Phone-Discharges',375,1440],['Mobile-33-Phone-LOA-open',375,1480],['Mobile-34-Phone-LOAs-next-op',375,1240],['Mobile-35-Phone-LOAs-next-training',375,1240],['Mobile-36-Phone-LOAs-date',375,1000],['Mobile-37-Phone-New-LOA',375,812],['Mobile-38-Phone-New-LOA-late',375,812],['Mobile-122-Tablet-Roster',768,1200],['Mobile-123-Tablet-LOAs',768,1260]];
for (const [b,w,h] of boards) test(b, async ({ browser }) => {
  const r = await renderPage(browser, `/design/originals/screens/${b}.dc.html`, w, h);
  await r.page.screenshot({ path: `C:/Users/Tim/.agent-scratch/site-pairs/personnel/orig/${b}.png`, fullPage: true });
  await r.context.close();
});
