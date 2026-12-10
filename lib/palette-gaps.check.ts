import { CATALOG } from './builder';
import { KIND_VISUAL } from '../components/studio/kindVisual';

const fail = (msg: string) => {
  console.error(msg);
  process.exit(1);
};

const catalogIds = CATALOG.map(k => k.id);
const visualIds = Object.keys(KIND_VISUAL);
const missingVisual = catalogIds.filter(id => !KIND_VISUAL[id]);
const extraVisual = visualIds.filter(id => !catalogIds.includes(id));
if (missingVisual.length) fail('KIND_VISUAL missing: ' + missingVisual.join(','));
if (extraVisual.length) fail('KIND_VISUAL extra: ' + extraVisual.join(','));

console.log('palette visual covers', catalogIds.length, 'kinds');
console.log(CATALOG.map(k => k.name).join(' | '));
