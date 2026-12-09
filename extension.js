const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const { isDeepStrictEqual } = require('util');

const COLOURS = 'workbench.colorCustomizations';
const TOKENS = 'editor.tokenColorCustomizations';
const SEMANTIC = 'editor.semanticTokenColorCustomizations';
const STATE = 'applied';

// Themes often leave these out and rely on VS Code's defaults, which would
// otherwise come from the UI theme.
function defaults(dark) {
  const bg = dark ? '#1e1e1e' : '#ffffff';
  const fg = dark ? '#d4d4d4' : '#333333';
  const panel = dark ? '#252526' : '#f3f3f3';
  return {
    'editor.background': bg,
    'editor.foreground': fg,
    'editorGutter.background': bg,
    'editorCursor.foreground': fg,
    'editorLineNumber.foreground': '#858585',
    'editorLineNumber.activeForeground': fg,
    'editor.selectionBackground': dark ? '#264f78' : '#add6ff',
    'editor.inactiveSelectionBackground': dark ? '#3a3d41' : '#e5ebf1',
    'editor.lineHighlightBorder': dark ? '#282828' : '#eeeeee',
    'editorIndentGuide.background1': dark ? '#404040' : '#d3d3d3',
    'editorWhitespace.foreground': dark ? '#404040' : '#d3d3d3',
    'editorWidget.background': panel,
    'editorWidget.foreground': fg,
    'editorSuggestWidget.background': panel,
    'editorSuggestWidget.foreground': fg,
    'editorHoverWidget.background': panel,
    'editorHoverWidget.foreground': fg
  };
}

// Theme files are JSON with comments and trailing commas.
function parseJsonc(text) {
  const strings = /("(?:\\.|[^"\\])*")/.source;
  const noComments = text.replace(
    new RegExp(strings + /|\/\/[^\n]*|\/\*[\s\S]*?\*\//.source, 'g'),
    (_m, s) => s || ''
  );
  const clean = noComments.replace(
    new RegExp(strings + /|,(?=\s*[}\]])/.source, 'g'),
    (_m, s) => s || ''
  );
  return JSON.parse(clean.replace(/^\uFEFF/, ''));
}

function loadTheme(file) {
  const theme = parseJsonc(fs.readFileSync(file, 'utf8'));
  const base = theme.include
    ? loadTheme(path.join(path.dirname(file), theme.include))
    : { colors: {}, tokenColors: [] };
  if (typeof theme.tokenColors === 'string') {
    throw new Error('This theme uses an old file format.');
  }
  return {
    colors: { ...base.colors, ...theme.colors },
    tokenColors: [...base.tokenColors, ...(theme.tokenColors || theme.settings || [])]
  };
}

function installedThemes() {
  return vscode.extensions.all.flatMap(ext =>
    (ext.packageJSON.contributes?.themes || []).map(theme => ({
      label: theme.label || theme.id,
      file: path.join(ext.extensionPath, theme.path),
      dark: theme.uiTheme === 'vs-dark' || theme.uiTheme === 'hc-black'
    }))
  );
}

// Only user-level values, so workspace settings are never copied into them.
function read(name) {
  return { ...vscode.workspace.getConfiguration().inspect(name)?.globalValue };
}

function write(name, value) {
  return vscode.workspace
    .getConfiguration()
    .update(name, Object.keys(value).length ? value : undefined,
      vscode.ConfigurationTarget.Global);
}

// Put back what was there before, leaving anything the user has since edited.
async function reset(context) {
  const applied = context.globalState.get(STATE);
  if (!applied) return;

  for (const [name, { ours, previous }] of Object.entries(applied)) {
    const current = read(name);
    for (const key of Object.keys(ours)) {
      if (!isDeepStrictEqual(current[key], ours[key])) continue;
      if (key in previous) current[key] = previous[key];
      else delete current[key];
    }
    await write(name, current);
  }
  await context.globalState.update(STATE, undefined);
}

async function apply(context, choice) {
  const theme = loadTheme(choice.file); // fail before changing anything
  await reset(context);

  const colours = defaults(choice.dark);
  for (const [key, value] of Object.entries(theme.colors)) {
    // Editor colours only. "editorGroup" colours belong to the tab strip.
    if (/^editor(?!Group)/.test(key) && value) colours[key] = value;
  }
  const rules = theme.tokenColors.filter(rule => rule.scope);

  const changes = {
    [COLOURS]: colours,
    // The user's own rules go last so that they still win.
    [TOKENS]: { textMateRules: [...rules, ...(read(TOKENS).textMateRules || [])] },
    [SEMANTIC]: { enabled: false }
  };

  const applied = {};
  for (const [name, ours] of Object.entries(changes)) {
    const current = read(name);
    const previous = {};
    for (const key of Object.keys(ours)) {
      if (key in current) previous[key] = current[key];
    }
    applied[name] = { ours, previous };
  }
  await context.globalState.update(STATE, applied); // backup first

  for (const [name, ours] of Object.entries(changes)) {
    await write(name, { ...read(name), ...ours });
  }
}

async function select(context) {
  const choice = await vscode.window.showQuickPick(installedThemes(), {
    placeHolder: 'Select a theme for the editor only'
  });
  if (!choice) return;
  try {
    await apply(context, choice);
  } catch (error) {
    vscode.window.showErrorMessage(`Editor Theme: ${error.message}`);
  }
}

function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('editorTheme.select', () => select(context)),
    vscode.commands.registerCommand('editorTheme.reset', () => reset(context))
  );
}

module.exports = { activate };
