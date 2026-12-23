import test from 'node:test';
import assert from 'node:assert/strict';
import { nov13ToolsA } from '../src/data/nov13-tools-a.js';
test('Hours examples remain available without repeating results before Formula', () => {
  const page = nov13ToolsA['hours-calculator'];
  assert.equal(page.howItWorks.length, 3);
  assert.ok(page.howItWorks.every(line => !line.includes('produces the headline')));
  assert.equal(page.examples.length, 3);
  assert.match(page.examples[0].paragraphs[1], /8 hours 30 minutes/);
  assert.match(page.examples[1].paragraphs[1], /8 hours 30 minutes/);
  assert.match(page.examples[2].paragraphs[1], /02:15/);
  assert.equal(page.table.rows.length, 4);
  assert.match(nov13ToolsA['average-calculator'].howItWorks.at(-1), /produces the headline/);
});
