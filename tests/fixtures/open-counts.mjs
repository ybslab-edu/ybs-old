// 僅供離線測試；兩情境都讀取目前名單，不修改產品檔。
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
export const fixedNow = '2026-11-09T04:00:00Z';
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const context = vm.createContext({location:{pathname:'/115-g9/teacher/'}});
for (const path of ['assets/curriculum.js','assets/activities.js','assets/lock.js']) vm.runInContext(read(path), context);
export const extraOpen = process.env.OPENCOUNT_EXTRA === '1';
const extra = vm.runInContext(`ACTIVITIES.findLast(a => a.course === '115-g9' && !isActivityOpen(a, Date.parse('${fixedNow}')))?.href.split('/')[1]`, context);
if (extraOpen && !extra) throw Error('沒有可模擬提早開放的活動');
export const lockSource = read('assets/lock.js').replace(/('115-g9'\s*:\s*\[)/, '$1' + (extraOpen ? "'" + extra + "', " : ''));
export const earlyOpen = [...lockSource.match(/'115-g9'\s*:\s*\[([^\]]*)\]/)[1].matchAll(/'([a-z0-9-]+)'/g)].map(m => m[1]);
export async function expectedCatalog(page) {
  return page.evaluate(early => {
    const all = ACTIVITIES.filter(a => a.course === '115-g9');
    const open = all.filter(a => early.includes(a.href.split('/')[1]) || isActivityOpen(a));
    const passed = a => a.rounds.filter((_, round) => meMock.records.some(r => r.uid === 'synthetic-one' && r.activity === a.week && r.round === round)).length;
    const stats = list => {
      const total = list.reduce((n,a) => n + a.rounds.length, 0);
      const count = list.reduce((n,a) => n + passed(a), 0);
      return {total, passed:count, percent:Math.round(total ? count / total * 100 : 0)};
    };
    return {count:all.length, openCount:open.length, upcoming:all.filter(a => !open.includes(a) && !passed(a)).length,
      closedActivity:all.find(a => !open.includes(a) && a.codes.some(c => /^資D-/.test(c)))?.week,
      nextDate:all.filter(a => !open.includes(a)).sort((a,b) => a.date.localeCompare(b.date))[0]?.date.slice(5).replace('-', '.'),
      open:stats(open), term:stats(all),
      openS:stats(open.filter(a => a.codes.some(c => /^資S-/.test(c))))};
  }, earlyOpen);
}
