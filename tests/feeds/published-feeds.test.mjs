import test from 'node:test';
import assert from 'node:assert/strict';
import { publishedFeedConfiguration, publishedFeedPaths, publishedFeedUrl } from '../../src/io/published-feeds.ts';
import { PUBLIC_SITE } from '../../src/domain/core/site.ts';

test('Sites 使用 CI 已发布快照；Pages 子路径与本地版保持同源地址', () => {
  assert.equal(publishedFeedConfiguration(true, '/').source, PUBLIC_SITE);
  assert.equal(publishedFeedConfiguration(false, '/Tamatamatori/').source, '/Tamatamatori/');
  assert.equal(publishedFeedConfiguration(false).source, '/');
  assert.deepEqual(publishedFeedPaths, { stations: 'orbits/stations.json', comets: 'comets/catalog.json' });
  assert.equal(publishedFeedUrl('stations'), '/orbits/stations.json');
  assert.equal(publishedFeedUrl('comets'), '/comets/catalog.json');
});
