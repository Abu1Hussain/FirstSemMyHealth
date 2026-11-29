// Reads the bundled fictional sample lab report.
//
// One parser, two places: the gateway builds its trusted text fixture from
// it at build time (tools/generate_demo_sample.mjs), and the MyHealth website
// bundles an identical copy to read the same PDF in the visitor's browser.
// Both work from pdf.js text positions, so every fact carries the page number
// pdf.js reports for it — never a page guessed from the text.
//
// Plain ES module with no imports: the website build strips `export` and
// concatenates it into its browser bundle.

export const SAMPLE_REPORT_PARSER_VERSION = 1;

const LINE_TOLERANCE = 3;  // points: items this close vertically share a line
const CELL_GAP = 4;        // points: smaller horizontal gaps join one cell

/** pdf.js document → [{page, lines: [{text, cells: [{x, text}]}]}]. */
export async function readPdfLines(doc) {
  const pages = [];
  for (let number = 1; number <= doc.numPages; number++) {
    const page = await doc.getPage(number);
    const content = await page.getTextContent();
    const items = content.items
      .filter(item => typeof item.str === 'string' && item.str.trim())
      .map(item => ({ x: item.transform[4], y: item.transform[5], width: item.width || 0, text: item.str }))
      .sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const item of items) {
      let line = lines.find(l => Math.abs(l.y - item.y) <= LINE_TOLERANCE);
      if (!line) lines.push(line = { y: item.y, items: [] });
      line.items.push(item);
    }
    lines.sort((a, b) => b.y - a.y);
    pages.push({
      page: number,
      lines: lines.map(line => {
        const cells = [];
        for (const item of line.items.sort((a, b) => a.x - b.x)) {
          const last = cells.at(-1);
          if (last && item.x - last.end < CELL_GAP) {
            last.text += (item.x - last.end > 0.5 ? ' ' : '') + item.text;
            last.end = item.x + item.width;
          } else {
            cells.push({ x: Math.round(item.x * 10) / 10, end: item.x + item.width, text: item.text });
          }
        }
        const clean = cells.map(c => ({ x: c.x, text: c.text.replace(/\s+/g, ' ').trim() })).filter(c => c.text);
        return { text: clean.map(c => c.text).join(' '), cells: clean };
      }).filter(line => line.text),
    });
  }
  return pages;
}

const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'result';

/**
 * Lines → the report's printed facts. Nothing is inferred: a field is
 * absent when the PDF does not print it.
 */
export function parseSampleReport(pages) {
  const report = { title: null, subtitle: null, reportDate: null, sampleCode: null, results: [], notes: [], pageCount: pages.length };
  const keys = new Set();
  for (const { page, lines } of pages) {
    let resultX = null;
    let inNotes = false;
    for (const line of lines) {
      const { text, cells } = line;
      if (/^page \d+ of \d+$/i.test(cells.at(-1)?.text ?? '')) { inNotes = false; continue; }
      let match;
      if ((match = text.match(/^report date\s*:\s*(.+)$/i))) {
        report.reportDate ??= { value: match[1].trim(), page };
        continue;
      }
      if ((match = text.match(/^sample id\s*:\s*(.+)$/i))) {
        report.sampleCode ??= { value: match[1].trim(), page };
        continue;
      }
      if (cells.length >= 2 && /^test$/i.test(cells[0].text) && /^result$/i.test(cells.at(-1).text)) {
        resultX = cells.at(-1).x;
        inNotes = false;
        continue;
      }
      if (resultX !== null && cells.length >= 2 && cells.at(-1).x >= resultX - 2) {
        const label = cells.filter(c => c.x < resultX - 2).map(c => c.text).join(' ').trim();
        const printed = cells.filter(c => c.x >= resultX - 2).map(c => c.text).join(' ').trim();
        if (label && printed) {
          const number = printed.match(/^([<>]?\d+(?:[.,]\d+)?)\s*(.*)$/);
          let key = slug(label);
          for (let i = 2; keys.has(key); i++) key = `${slug(label)}_${i}`;
          keys.add(key);
          report.results.push({ key, label, value: number ? number[1] : printed, unit: number ? number[2].trim() : '', text: printed, page });
          continue;
        }
      }
      resultX = null;
      if (/^(?:report )?notes?$/i.test(text)) { inNotes = true; continue; }
      if (inNotes) { report.notes.push({ text, page }); continue; }
      if (!report.title && /\breport\b/i.test(text)) { report.title = { value: text, page }; continue; }
      if (report.title && !report.subtitle && !report.reportDate && !report.sampleCode) {
        report.subtitle = { value: text, page };
      }
    }
  }
  return report;
}

/** Every printed fact by field id, with its page. */
export function reportFacts(report) {
  const facts = new Map();
  const add = (field, label, value, unit, page) => facts.set(field, { field, label, value, unit, text: unit ? `${value} ${unit}` : value, page });
  if (report.title) add('title', 'Report title', report.title.value, '', report.title.page);
  if (report.reportDate) add('report_date', 'Report date', report.reportDate.value, '', report.reportDate.page);
  if (report.sampleCode) add('sample_code', 'Sample ID', report.sampleCode.value, '', report.sampleCode.page);
  for (const r of report.results) add(`result:${r.key}`, r.label, r.value, r.unit, r.page);
  report.notes.forEach((note, i) => add(`note:${i}`, 'Report note', note.text, '', note.page));
  return facts;
}

/** The questions a visitor may ask about this report. */
export function reportIntents(report) {
  const intents = ['summary'];
  if (report.results.length) intents.push('results');
  if (report.reportDate) intents.push('report_date');
  if (report.sampleCode) intents.push('sample_code');
  intents.push('notes');
  for (const r of report.results) intents.push(`result:${r.key}`);
  return intents;
}

/** The facts an answer to [intent] must contain. */
export function requiredFacts(report, intent) {
  const results = report.results.map(r => `result:${r.key}`);
  switch (intent) {
    case 'summary': return [...(report.reportDate ? ['report_date'] : []), ...results];
    case 'results': return results;
    case 'report_date': return report.reportDate ? ['report_date'] : [];
    case 'sample_code': return report.sampleCode ? ['sample_code'] : [];
    case 'notes': return report.notes.map((_, i) => `note:${i}`);
    default: return intent.startsWith('result:') && results.includes(intent) ? [intent] : [];
  }
}
