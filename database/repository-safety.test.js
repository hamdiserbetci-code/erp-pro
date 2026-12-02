import test from 'node:test';
import assert from 'node:assert/strict';
import {access,readFile} from 'node:fs/promises';
test('Vercel CLI credentials are excluded from the release checkout',async()=>{
  await assert.rejects(access('.appdata/com.vercel.cli/Data/auth.json'),{code:'ENOENT'});
  const ignore=await readFile('.gitignore','utf8');
  assert.match(ignore,/^\.appdata\/$/m);
  assert.match(ignore,/^\.localappdata\/$/m);
});
