import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { isRetiredThemeLabel } from '../src/content/conference2027';

const obsoleteCopy = [
  /\btheme coming soon\b/i,
  /\btheme to be announced\b/i,
  /\b(?:conference )?theme will be announced(?: soon)?\b/i,
  /\btheme is being kept private\b/i,
  /\bkeep 2027 theme private\b/i,
  /\bconference date and new theme will be revealed\b/i,
];
const allowedSendFiles = new Set([
  'netlify/shared/email-utils.ts',
  'netlify/functions/sponsor-outreach.ts',
]);

/** The HTML shell is visible before React and settings load, including link previews. */
export function inspectEventHtml(filename: string, content: string): string[] {
  const activeHtml = content.replace(/<!--[\s\S]*?-->/g, '');
  return obsoleteCopy.some(pattern => pattern.test(activeHtml))
    ? [`${filename}: Retired theme announcement copy in the initial HTML.`]
    : [];
}

export function inspectEventSource(filename: string, content: string): string[] {
  const problems: string[] = [];
  const relativeName = filename.replaceAll(path.sep, '/');
  const source = ts.createSourceFile(filename, content, ts.ScriptTarget.Latest, true,
    filename.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const fail = (node: ts.Node, message: string) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
    problems.push(`${filename}:${line + 1}: ${message}`);
  };
  const visit = (node: ts.Node) => {
    // Comments and recognition regexes are deliberately excluded: old saved
    // messages still need repair and historical facts must remain intact.
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node) || ts.isJsxText(node)) {
      if (obsoleteCopy.some(pattern => pattern.test(node.text))) fail(node, 'Retired theme announcement copy. Use the published event content.');
      const parent = node.parent;
      if (ts.isPropertyAssignment(parent) && parent.initializer === node && ['themeName', 'theme_name'].includes(parent.name.getText(source).replace(/['"]/g, ''))
        && isRetiredThemeLabel(node.text)) fail(node, 'Retired theme default. Use the published event content.');
    }
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const method = ts.isPropertyAccessExpression(callee) ? callee.name.text
        : ts.isElementAccessExpression(callee) && callee.argumentExpression && ts.isStringLiteralLike(callee.argumentExpression) ? callee.argumentExpression.text
        : ts.isIdentifier(callee) ? callee.text : undefined;
      if ((method === 'createTransport' && relativeName !== 'netlify/shared/smtp-runtime.ts')
        || (method === 'sendMail' && !allowedSendFiles.has(relativeName))) {
        fail(node, 'SMTP bypass. Use shared secure sending so HTML and plain text receive current event details.');
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return problems;
}

function checkProject() {
  const files: string[] = [];
  function collect(folder: string) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (['assets', 'email-assets'].includes(entry.name)) continue;
      const filename = path.join(folder, entry.name);
      if (entry.isDirectory()) collect(filename);
      else if (/\.(?:ts|tsx|mjs|js)$/.test(filename)) files.push(filename);
    }
  }
  for (const root of ['src', 'netlify/functions', 'netlify/shared']) collect(root);
  const problems = [
    ...inspectEventHtml('index.html', readFileSync('index.html', 'utf8')),
    ...files.flatMap(filename => inspectEventSource(filename, readFileSync(filename, 'utf8'))),
  ];
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  } else console.log(`Event-content guard passed: initial HTML and ${files.length} source files; no retired theme copy or SMTP bypass.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) checkProject();
