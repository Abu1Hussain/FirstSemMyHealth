// Documents the visitor attaches to MyHealth AI on the website, read in the
// browser the way the MyHealth app reads them (lib/services/documents/
// document_text.dart in Meftah7/myhealthcare_v2): PDF, Word (.docx) or plain
// text, at most 20 MB, the extension must match the bytes, programs are
// refused. The file itself never leaves the browser; only its text, with
// identifiers removed (below, and again by the gateway), is sent for a summary
// or an answer.

const DOC_LIMITS = { bytes: 20 * 1024 * 1024, chars: 200000, pages: 150, xmlBytes: 40 * 1024 * 1024 };
const DOC_ACCEPT = '.pdf,.docx,.doc,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,text/plain';

// The app's messages for each problem (care_navigator_panel.dart _Ui.document).
const DOC_PROBLEMS = {
  empty: 'This file is empty.',
  tooLarge: 'This file is larger than 20 MB.',
  unsupportedType: 'This type is not supported. Choose a PDF, Word (.docx/.doc) or text (.txt) file.',
  legacyWord: 'Older Word (.doc) files can’t be read on the website. Save it as .docx or PDF and attach that.',
  mismatch: 'The file’s contents don’t match its extension.',
  executable: 'This is a program file, not a document.',
  encrypted: 'This file is password-protected. Save a copy without a password and attach that.',
  malformed: 'This file is damaged or cannot be read.',
  noText: 'No readable text. This looks like a scanned document. Attach a searchable PDF.',
  unsupportedEncoding: 'This text file’s encoding isn’t supported. Save it as UTF-8.',
  tooComplex: 'This file is too large or complex to read here.'
};

class DocumentProblem extends Error {
  constructor(kind) { super(DOC_PROBLEMS[kind] ?? DOC_PROBLEMS.malformed); this.kind = kind; }
}

const DOC_TYPES = { pdf: 'PDF', docx: 'Word', doc: 'Word', txt: 'Text' };

function documentFormat(name) {
  const ext = /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase();
  return ext && DOC_TYPES[ext] ? ext : null;
}

/** A plain "3.4 MB" / "820 KB" size, as in the app. */
function formatFileSize(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const startsWith = (bytes, magic) => magic.every((b, i) => bytes[i] === b);
const MAGIC = { pdf: [0x25, 0x50, 0x44, 0x46], zip: [0x50, 0x4b, 0x03, 0x04], cfb: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] };

/** The checks the app makes before reading (checkDocument). */
function checkDocument(name, bytes) {
  const format = documentFormat(name);
  if (!format) throw new DocumentProblem('unsupportedType');
  if (!bytes.length) throw new DocumentProblem('empty');
  if (bytes.length > DOC_LIMITS.bytes) throw new DocumentProblem('tooLarge');
  // Windows (MZ), Linux (ELF) and macOS (Mach-O) programs, whatever they are called.
  if (startsWith(bytes, [0x4d, 0x5a]) || startsWith(bytes, [0x7f, 0x45, 0x4c, 0x46]) ||
      [[0xfe, 0xed, 0xfa, 0xce], [0xfe, 0xed, 0xfa, 0xcf], [0xce, 0xfa, 0xed, 0xfe], [0xcf, 0xfa, 0xed, 0xfe]].some(m => startsWith(bytes, m))) {
    throw new DocumentProblem('executable');
  }
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 1024));
  const ok = {
    pdf: head.includes('%PDF-'),
    docx: startsWith(bytes, MAGIC.zip) || startsWith(bytes, MAGIC.cfb),
    doc: startsWith(bytes, MAGIC.cfb),
    txt: !head.startsWith('%PDF-') && !startsWith(bytes, MAGIC.zip) && !startsWith(bytes, MAGIC.cfb)
  }[format];
  if (!ok) throw new DocumentProblem('mismatch');
  return format;
}

// --- PDF ------------------------------------------------------------------------

let pdfjsLibrary;
async function loadPdfjs(config) {
  pdfjsLibrary ??= await import(new URL(config.pdfjs, document.baseURI).href);
  pdfjsLibrary.GlobalWorkerOptions.workerSrc = new URL(config.pdfWorker, document.baseURI).href;
  return pdfjsLibrary;
}

async function readPdfDocument(bytes, config, onPage) {
  const pdfjs = await loadPdfjs(config);
  let doc;
  try {
    doc = await pdfjs.getDocument({ data: bytes.slice(), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 }).promise;
  } catch (error) {
    throw new DocumentProblem(error?.name === 'PasswordException' ? 'encrypted' : 'malformed');
  }
  try {
    const total = Math.min(doc.numPages, DOC_LIMITS.pages);
    const pages = [];
    let chars = 0;
    for (let number = 1; number <= total && chars < DOC_LIMITS.chars; number++) {
      onPage?.(number, total);
      const content = await (await doc.getPage(number)).getTextContent();
      const rows = [];
      for (const item of content.items) {
        if (typeof item.str !== 'string' || !item.str.trim()) continue;
        const y = item.transform[5];
        let row = rows.find(r => Math.abs(r.y - y) <= 3);
        if (!row) rows.push(row = { y, items: [] });
        row.items.push({ x: item.transform[4], text: item.str });
      }
      const lines = rows.sort((a, b) => b.y - a.y)
        .map(r => ({ text: r.items.sort((a, b) => a.x - b.x).map(i => i.text).join(' ').replace(/\s+/g, ' ').trim() }))
        .filter(l => l.text);
      chars += lines.reduce((n, l) => n + l.text.length + 1, 0);
      pages.push({ page: number, lines });
    }
    const text = pages.flatMap(p => p.lines.map(l => l.text)).join('\n');
    return { text, pages, complete: doc.numPages <= DOC_LIMITS.pages && text.length <= DOC_LIMITS.chars };
  } finally {
    doc.destroy();
  }
}

// --- Word (.docx) -----------------------------------------------------------------

async function inflateRaw(data, limit) {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) { await reader.cancel(); throw new DocumentProblem('tooComplex'); }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

/** One entry of a zip archive, read from its central directory. */
async function zipEntry(bytes, wanted) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new DocumentProblem('malformed');
  const count = view.getUint16(eocd + 10, true);
  let at = view.getUint32(eocd + 16, true);
  if (count > 5000) throw new DocumentProblem('tooComplex');
  for (let n = 0; n < count; n++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw new DocumentProblem('malformed');
    const method = view.getUint16(at + 10, true);
    const compressed = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true);
    const comment = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    if (name === wanted) {
      if (local + 30 > bytes.length || view.getUint32(local, true) !== 0x04034b50) throw new DocumentProblem('malformed');
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + compressed);
      if (method === 0) return data;
      if (method === 8) return inflateRaw(data, DOC_LIMITS.xmlBytes);
      throw new DocumentProblem('malformed');
    }
    at += 46 + nameLength + extra + comment;
  }
  return null;
}

async function readDocx(bytes) {
  // Office stores a password-protected .docx inside an OLE container.
  if (startsWith(bytes, MAGIC.cfb)) throw new DocumentProblem('encrypted');
  const xml = await zipEntry(bytes, 'word/document.xml');
  if (!xml) throw new DocumentProblem('malformed');
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(xml), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new DocumentProblem('malformed');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const lines = [];
  for (const p of doc.getElementsByTagNameNS(W, 'p')) {
    let line = '';
    const walk = node => {
      for (const child of node.childNodes) {
        if (child.namespaceURI === W && child.localName === 't') line += child.textContent;
        else if (child.namespaceURI === W && child.localName === 'tab') line += '\t';
        else if (child.namespaceURI === W && (child.localName === 'br' || child.localName === 'cr')) line += '\n';
        else if (child.namespaceURI === W && child.localName === 'p') continue;
        else if (child.nodeType === 1) walk(child);
      }
    };
    walk(p);
    if (line.trim()) lines.push(line.trim());
  }
  const text = lines.join('\n');
  return { text: text.slice(0, DOC_LIMITS.chars), complete: text.length <= DOC_LIMITS.chars };
}

// --- Plain text --------------------------------------------------------------------

function readTxt(bytes) {
  let text;
  if (startsWith(bytes, [0xff, 0xfe])) text = new TextDecoder('utf-16le').decode(bytes.subarray(2));
  else if (startsWith(bytes, [0xfe, 0xff])) text = new TextDecoder('utf-16be').decode(bytes.subarray(2));
  else {
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(startsWith(bytes, [0xef, 0xbb, 0xbf]) ? bytes.subarray(3) : bytes); }
    catch { throw new DocumentProblem('unsupportedEncoding'); }
  }
  text = text.replace(/\r\n?/g, '\n').trim();
  return { text: text.slice(0, DOC_LIMITS.chars), complete: text.length <= DOC_LIMITS.chars };
}

/** Reads an attached file in the browser: {format, text, pages?, complete}. */
async function readAttachedDocument(name, bytes, config, onPage) {
  const format = checkDocument(name, bytes);
  let result;
  if (format === 'pdf') result = await readPdfDocument(bytes, config, onPage);
  else if (format === 'docx') result = await readDocx(bytes);
  else if (format === 'doc') throw new DocumentProblem('legacyWord');
  else result = readTxt(bytes);
  if (!result.text.trim()) throw new DocumentProblem(format === 'pdf' ? 'noText' : 'empty');
  return { format, ...result };
}

// --- Identifiers removed before anything leaves the browser -------------------------
// The same rules the gateway applies (services/report_ai/assistant_guard.mjs
// redactPersonal and document_assistant.mjs redactDocument); it applies them again.

const PERSONAL = [
  [/\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g, '[email]'],
  [/https?:\/\/\S+|www\.\S+/gi, '[link]'],
  [/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b/g, '[date]'],
  [/(?:\+|00)\d[\d\s-]{6,16}\d/g, '[phone]'],
  [/\b\d[\d\s-]{4,}\d\b/g, m => (m.replace(/\D/g, '').length >= 6 ? '[number]' : m)],
  [/[٠-٩]{6,}/g, '[number]'],
  [/\b(my name is|i am called|i'?m called|call me)\s+[\p{L}'-]+(\s+[\p{L}'-]+)?/giu, '$1 [name]'],
  [/(اسمي|إسمي)\s+[\p{L}]+(\s+[\p{L}]+)?/gu, '$1 [name]']
];
function redactPersonalText(text) {
  let out = String(text);
  for (const [pattern, replacement] of PERSONAL) out = out.replace(pattern, replacement);
  return out;
}

const escapeRx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ID_LABELS = ['patient', 'patient name', 'name', 'full name', 'surname', 'first name', 'last name', 'cpr', 'cpr no', 'cpr number',
  'id', 'id no', 'id number', 'national id', 'passport', 'passport no', 'mrn', 'file no', 'file number',
  'record no', 'record number', 'patient id', 'dob', 'd.o.b', 'date of birth', 'birth date', 'age', 'sex', 'gender',
  'address', 'phone', 'mobile', 'tel', 'telephone', 'email', 'e-mail', 'nationality', 'doctor', 'physician',
  'consultant', 'clinician', 'referring doctor', 'signed by', 'issued by', 'employer', 'company',
  'الاسم', 'اسم المريض', 'المريض', 'الرقم الشخصي', 'رقم الهوية', 'الهوية', 'رقم الملف', 'تاريخ الميلاد', 'العمر',
  'الجنس', 'العنوان', 'الهاتف', 'الجوال', 'رقم الهاتف', 'البريد', 'البريد الإلكتروني', 'الجنسية', 'الطبيب',
  'الطبيب المعالج', 'جهة العمل'];
const ID_LINE = new RegExp(`^(\\s*(?:${ID_LABELS.map(escapeRx).join('|')})\\.?\\s*[:：\\-–]\\s*)(.+)$`, 'gimu');
const INLINE_LABELS = ['patient id', 'id', 'cpr', 'dob', 'date of birth', 'born', 'age', 'mrn', 'verification code', 'licence no', 'license no',
  'licence', 'license', 'issued by', 'signed by', 'clinician', 'doctor', 'physician', 'consultant', 'blood type',
  'document reference', 'reference', 'document id',
  'الرقم', 'الرقم الشخصي', 'تاريخ الميلاد', 'العمر', 'رمز التحقق', 'رقم الترخيص', 'صادرة عن', 'الطبيب', 'فصيلة الدم',
  'المرجع', 'مرجع المستند', 'معرّف المستند'];
const INLINE_ID = new RegExp(`(^[ \\t]*|[·•|;][ \\t]*)(${INLINE_LABELS.map(escapeRx).join('|')})(?![ \\t]+(?:(?:notes|summary)[ \\t]*$|ranges?\\b|intervals?\\b))\\.?[ \\t:：]+(?![ \\t:：])([^·•|;\\r\\n]+)`, 'gimu');
const ID_TOKENS = [
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  /\b[A-Za-z]+_[A-Za-z0-9_-]*\d[A-Za-z0-9_-]*\b/g,
  /\b[A-Z0-9]{4,}-[A-Z0-9]{4,}\b/g,
  /\b(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{8,}\b/g,
  /\b[A-Z]{1,4}-\d{3,}\b/g
];
const DOCTOR_NAME = /\b(Dr|Doctor)\.?[ \t]+\p{Lu}[\p{L}'-]+(?:[ \t]+\p{Lu}[\p{L}'-]+){0,2}/gu;

/** [text] with identity lines and identifiers removed. */
function redactDocumentText(text) {
  let out = String(text).replace(ID_LINE, '$1[removed]').replace(INLINE_ID, '$1$2 [removed]').replace(DOCTOR_NAME, '$1 [name]');
  for (const pattern of ID_TOKENS) out = out.replace(pattern, '[id]');
  return redactPersonalText(out);
}
