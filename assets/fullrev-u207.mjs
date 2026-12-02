import {mountWorkerActivity} from './dualsite-u207-worker.mjs';
import {createMockClient} from './dualsite-u207-mock.mjs';
// Source-page preview only. The formal release builder remains unchanged.
export async function mountScaffold(host){return mountWorkerActivity({host,client:createMockClient()});}
