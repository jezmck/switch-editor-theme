# Switch Editor Theme

Use one VS Code theme for the editor and another for everything else. For example: a dark editor with a light sidebar.

## Install

In VS Code, open **Extensions**, search for **Switch Editor Theme** by `jezmck`, and select **Install**.

## Use

1. Run **Preferences: Color Theme** to choose the theme for VS Code.
2. Run **Editor Theme: Select** to choose the theme for the editor.

To undo, run **Editor Theme: Reset**.

## How it works

VS Code has no direct setting for this. The extension copies the chosen theme's editor and code colours into your user settings:

- `workbench.colorCustomizations`
- `editor.tokenColorCustomizations`
- `editor.semanticTokenColorCustomizations`

## Limitations

- **Run Editor Theme: Reset before you uninstall.** Uninstalling does not remove the colours.
- Back up your `settings.json` before first use.
- Some code colours may differ from the chosen theme.
- Language-aware (semantic) colouring is turned off while an editor theme is active.
- Themes in the old `.tmTheme` format may not work.
- Workspace colour settings override the extension's colours.

## Licence

MIT. See `LICENSE.txt`.
