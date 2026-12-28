'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { chromium } = require('playwright');
const script = fs.readFileSync(path.resolve(__dirname, '../assets/js/admin-focus.js'), 'utf8');

function fixture(rowIndex, layout = 'cta') {
	const config = {
		acf_key: 'field_label',
		acf_name: 'label',
		acf_path: [
			{ type: 'field', key: 'field_sections' },
			{ type: 'row', kind: 'flexible_content', index: rowIndex, layout },
			{ type: 'field', key: 'field_links' },
			{ type: 'row', kind: 'repeater', index: 1 },
			{ type: 'field', key: 'field_label', name: 'label' }
		]
	};
	const sections = Array.from({ length: 20 }, (_, i) => {
		const links = [0, 1].map(j => `<tr class="acf-row">
			<td class="acf-field" data-key="field_label" data-name="label">
				<input value="Contact" id="link-${i}-${j}">
			</td></tr>`).join('');
		return `<div class="layout -collapsed" data-layout="cta">
			<button class="acf-fc-layout-handle">Section ${i}</button>
			<div class="acf-field" data-key="field_links"><div class="acf-input">
				<div class="acf-repeater"><table><tbody>${links}</tbody></table></div>
			</div></div></div>`;
	}).join('');
	return `<!doctype html><style>.-collapsed > .acf-field { display:none }</style>
		<input id="title">
		<div class="acf-field" data-key="field_sections"><div class="acf-input">
			<div class="acf-flexible-content"><div class="values">${sections}</div></div>
		</div></div>
		<script>
			document.querySelectorAll('.acf-fc-layout-handle').forEach(button => {
				button.onclick = () => button.parentElement.classList.toggle('-collapsed');
			});
			window.MRNContextualContentEditorFocus = ${JSON.stringify(config)};
		</script><script>${script}</script>`;
}

test('ACF deep links never pick a different row or steal focus back', async t => {
	const browser = await chromium.launch();
	t.after(() => browser.close());
	for (const width of [1440, 390]) {
		const page = await browser.newPage({ viewport: { width, height: 820 } });
		await page.clock.install();
		await page.clock.pauseAt(new Date(Date.now() + 2000));
		await page.setContent(fixture(17));
		await page.clock.runFor(500);
		assert.equal(await page.evaluate(() => document.activeElement.id), 'link-17-1');
		await page.focus('#title');
		await page.clock.runFor(3500);
		assert.equal(await page.evaluate(() => document.activeElement.id), 'title');
		for (const html of [fixture(25), fixture(17, 'missing')]) {
			await page.setContent(html);
			await page.clock.runFor(3500);
			assert.equal(await page.locator('.mrn-cce-admin-focus-target').count(), 0);
			assert.equal(await page.locator('.layout:not(.-collapsed)').count(), 0);
		}
		await page.setContent(fixture(17));
		await page.locator('#title').press('A');
		await page.clock.runFor(3500);
		assert.equal(await page.evaluate(() => document.activeElement.id), 'title');
		assert.equal(await page.locator('.mrn-cce-admin-focus-target').count(), 0);
		await page.close();
	}
});
