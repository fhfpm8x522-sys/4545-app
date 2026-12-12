import test from 'node:test';
import assert from 'node:assert/strict';
import { clampStadiumMapZoom, safeStadiumMapUrl, stadiumMapPresentation } from '../src/lib/stadium-map.mjs';

test('stadium maps need a source and reject ticket service placeholder images', () => {
  assert.equal(stadiumMapPresentation({ seating_map_image_url: 'https://stadium.org/full-map.jpg' }), null);
  assert.equal(safeStadiumMapUrl('https://tickets.org/seatingplan/noimage.gif'), null);
  const map = stadiumMapPresentation({ seating_map_url: 'https://stadium.org/official-map/', seating_map_image_url: 'https://tickets.org/seatingplan/noimage.gif' });
  assert.equal(map.sourceUrl, 'https://stadium.org/official-map/');
  assert.equal(map.imageUrl, null);
});

test('unsafe map and source URLs cannot render; valid publisher images and date remain intact', () => {
  for (const url of ['javascript:alert(1)', 'data:image/svg+xml,test', 'http://stadium.org/map', 'https://user:pass@stadium.org/map', 'https://127.0.0.1/map', 'https://private.local/map', 'https://stadium.org:8080/map', 'https://stadium.org\\@evil.org/map']) assert.equal(safeStadiumMapUrl(url), null);
  const map = stadiumMapPresentation({ seating_map_url: 'https://www.beitarfc.co.il/איצטדיון-טדי/', seating_map_image_url: 'https://www.beitarfc.co.il/wp-content/uploads/2019/04/Tedy-seats-map.jpg', source_checked_at: '2026-10-22T08:00:00Z' });
  assert.equal(map.imageUrl, 'https://www.beitarfc.co.il/wp-content/uploads/2019/04/Tedy-seats-map.jpg');
  assert.equal(map.checkedAt, '2026-10-22T08:00:00.000Z');
  assert.equal(stadiumMapPresentation({ seating_map_url: 'https://stadium.org/map', source_checked_at: 'not a date' }).checkedAt, null);
});

test('map zoom remains bounded and can be reset without shrinking labels below fit width', () => {
  assert.equal(clampStadiumMapZoom(75), 100);
  assert.equal(clampStadiumMapZoom(325), 300);
  assert.equal(clampStadiumMapZoom(126), 125);
  assert.equal(clampStadiumMapZoom(NaN), 100);
  assert.equal(clampStadiumMapZoom(Infinity), 100);
});
