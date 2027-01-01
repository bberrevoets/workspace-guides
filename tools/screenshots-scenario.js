// Runs inside the copy of VS Code that tools/screenshots.js starts: arranges the window for each picture of the
// README and asks the script outside to take it. See that file for how the two work together.
const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');

const talk = process.env.WORKSPACE_GUIDES_SHOTS_TALK;

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A command that may not exist in every version of VS Code: the picture is still worth taking without it. */
async function tidy(command, ...args) {
    try {
        await vscode.commands.executeCommand(command, ...args);
    } catch {
        // not in this version
    }
}

/** Asks the script outside for a picture and waits until it is there. */
async function shot(name) {
    await tidy('notifications.clearAll');
    await sleep(500);
    const done = path.join(talk, `${name}.done`);
    fs.writeFileSync(path.join(talk, `${name}.request`), '');
    const end = Date.now() + 60_000;
    while (!fs.existsSync(done)) {
        if (Date.now() > end) {
            throw new Error(`No picture "${name}" after a minute.`);
        }
        await sleep(200);
    }
    const error = fs.readFileSync(done, 'utf8');
    if (error) {
        throw new Error(`The picture "${name}" failed: ${error}`);
    }
}

exports.run = async function run() {
    const folder = vscode.workspace.workspaceFolders[0].uri;
    const guides = vscode.Uri.joinPath(folder, 'docs', 'guides');
    const guide = vscode.Uri.joinPath(guides, 'first-power-up.html');

    const extension = vscode.extensions.getExtension('BerrevoetsSystems.workspace-guides');
    await extension.activate();

    // A quiet window: the Explorer with the project's files and the Guides list, nothing else.
    await tidy('workbench.action.closeAllEditors');
    await tidy('workbench.action.closePanel');
    await tidy('workbench.action.closeAuxiliaryBar');
    await tidy('workbench.view.explorer');
    await tidy('outline.removeView');
    await tidy('timeline.removeView');
    await tidy('revealInExplorer', guide);
    await tidy('workspaceGuides.guides.focus');

    // 1. The Guides list, and a guide open in a tab with its ticks and readings.
    await vscode.commands.executeCommand('workspaceGuides.openFile', guide);
    await sleep(4000);
    await shot('guide-in-vscode');

    // 2. The same guide with its answers file next to it: the ticks are text in the project.
    await vscode.window.showTextDocument(vscode.Uri.joinPath(guides, 'first-power-up.answers.json'), {
        viewColumn: vscode.ViewColumn.Beside,
        preview: false,
    });
    await sleep(2500);
    await shot('answers-file');

    await tidy('workbench.action.closeAllEditors');
};
