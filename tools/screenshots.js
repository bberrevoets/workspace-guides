// Makes the pictures of the README (docs/images/*.png): VS Code with the example project open.
//
// Run: npm run screenshots. A VS Code window opens on the screen for about half a minute and closes again.
//
// It is the separate copy of VS Code that the integration test uses (.vscode-test/), with a profile of its own, so
// the VS Code you work in is not touched and the pictures look the same on every machine. The example project
// (examples/workspace) is copied to a temporary folder first: the pictures show its answers as they are in git.
//
// Two scripts work together. tools/screenshots-scenario.js runs inside that VS Code and arranges the window: it can
// run commands, but it cannot see the screen. This script stays outside and takes the picture through the debugging
// port of the window (the Chrome DevTools Protocol), which can see the screen but not run VS Code's commands. They
// talk through small files: "<name>.request" asks for a picture, "<name>.done" says it is there.
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { runTests } = require('@vscode/test-electron');

const root = path.join(__dirname, '..');
const images = path.join(root, 'docs', 'images');
const WIDTH = 1280;
const HEIGHT = 800;
const SCALE = 2; // twice the pixels: sharp on a high-resolution screen, and on the Marketplace page
const WIDER = 32; // the side bar gets this much wider, so the count behind a guide is not cut off

// The settings of the profile: a quiet window, nothing that differs from machine to machine.
const settings = {
    'workbench.colorTheme': 'Default Dark Modern',
    'workbench.startupEditor': 'none',
    'workbench.tips.enabled': false,
    'workbench.secondarySideBar.defaultVisibility': 'hidden',
    'workbench.layoutControl.enabled': false,
    'window.commandCenter': false,
    'window.zoomLevel': 0,
    'window.restoreWindows': 'none',
    'chat.disableAIFeatures': true,
    'chat.commandCenter.enabled': false,
    'editor.minimap.enabled': false,
    'editor.fontSize': 14,
    'explorer.openEditors.visible': 0,
    'git.enabled': false,
    'security.workspace.trust.enabled': false,
    'telemetry.telemetryLevel': 'off',
    'update.mode': 'none',
    'extensions.ignoreRecommendations': true,
};

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/** A port nobody uses, for the debugging connection. */
function freePort() {
    return new Promise((resolve, reject) => {
        const server = net.createServer();
        server.on('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const { port } = server.address();
            server.close(() => resolve(port));
        });
    });
}

/** One question to the window over its debugging connection. */
function ask(socket, counter, method, params = {}) {
    const id = ++counter.id;
    return new Promise((resolve, reject) => {
        const onMessage = (event) => {
            const message = JSON.parse(event.data);
            if (message.id !== id) {
                return;
            }
            socket.removeEventListener('message', onMessage);
            if (message.error) {
                reject(new Error(`${method}: ${message.error.message}`));
            } else {
                resolve(message.result);
            }
        };
        socket.addEventListener('message', onMessage);
        socket.send(JSON.stringify({ id, method, params }));
    });
}

/** A number that a bit of script in the window works out. */
async function measure(socket, counter, expression) {
    const { result } = await ask(socket, counter, 'Runtime.evaluate', { expression, returnByValue: true });
    return typeof result.value === 'number' ? result.value : 0;
}

let sideBarIsWide = false;

/** Drags the edge between the side bar and the editor to the right, as a hand with a mouse would. No command does it. */
async function widenSideBar(socket, counter) {
    const edge = await measure(socket, counter, 'Math.round(document.querySelector(".part.sidebar")?.getBoundingClientRect().right ?? 0)');
    if (!edge) {
        return;
    }
    const mouse = (type, x) => ask(socket, counter, 'Input.dispatchMouseEvent', { type, x, y: 400, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    await mouse('mousePressed', edge);
    for (let step = 1; step <= 4; step++) {
        await ask(socket, counter, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x: edge + (WIDER * step) / 4, y: 400, button: 'left', buttons: 1 });
        await sleep(60);
    }
    await mouse('mouseReleased', edge + WIDER);
    // Away with the pointer: resting on the edge it keeps that edge lit.
    await ask(socket, counter, 'Input.dispatchMouseEvent', { type: 'mouseMoved', x: 200, y: 560, button: 'none', buttons: 0 });
    await sleep(1200);
}

/** A picture of the VS Code window, as PNG. */
async function capture(port, file) {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    // The window itself: a page of VS Code's own, not a guide's page and not a helper process.
    const page = targets.find((target) => target.type === 'page' && /workbench/.test(target.url));
    if (!page) {
        throw new Error(`No VS Code window found on the debugging port. Seen: ${targets.map((t) => `${t.type} ${t.url}`).join('; ')}`);
    }
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        socket.addEventListener('open', resolve, { once: true });
        socket.addEventListener('error', () => reject(new Error('The debugging connection to VS Code failed.')), { once: true });
    });
    const counter = { id: 0 };
    try {
        // A fixed size, whatever the screen is. The sharpness is not set here but with --force-device-scale-factor at
        // the start: a guide is drawn by a process of its own, and enlarged afterwards its text would come out soft.
        await ask(socket, counter, 'Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 0, mobile: false });
        await sleep(1500); // VS Code lays the window out again
        if (!sideBarIsWide) {
            await widenSideBar(socket, counter);
            sideBarIsWide = true;
        }
        // Without the title bar: it says "[Extension Development Host]", which no user ever sees.
        const top = await measure(socket, counter, 'Math.ceil(document.querySelector(".part.titlebar")?.getBoundingClientRect().bottom ?? 0)');
        const { data } = await ask(socket, counter, 'Page.captureScreenshot', {
            format: 'png',
            clip: { x: 0, y: top, width: WIDTH, height: HEIGHT - top, scale: 1 },
        });
        fs.writeFileSync(file, Buffer.from(data, 'base64'));
    } finally {
        socket.close();
    }
}

async function main() {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-guides-shots-'));
    const workspace = path.join(temp, 'sensor-board'); // the folder's name shows in the Explorer
    const profile = path.join(temp, 'profile');
    const talk = path.join(temp, 'talk');
    fs.cpSync(path.join(root, 'examples', 'workspace'), workspace, { recursive: true });
    fs.mkdirSync(path.join(profile, 'User'), { recursive: true });
    fs.writeFileSync(path.join(profile, 'User', 'settings.json'), JSON.stringify(settings, null, 2));
    fs.mkdirSync(talk);
    fs.mkdirSync(images, { recursive: true });

    const port = await freePort();
    const made = [];
    let running = true;
    // Outside VS Code: take a picture whenever the script inside asks for one.
    const watcher = (async () => {
        while (running) {
            for (const request of fs.readdirSync(talk).filter((name) => name.endsWith('.request'))) {
                const name = request.slice(0, -'.request'.length);
                const file = path.join(images, `${name}.png`);
                let error = '';
                try {
                    await capture(port, file);
                    made.push(file);
                } catch (problem) {
                    error = problem instanceof Error ? problem.message : String(problem);
                }
                fs.rmSync(path.join(talk, request));
                fs.writeFileSync(path.join(talk, `${name}.done`), error);
            }
            await sleep(200);
        }
    })();

    try {
        await runTests({
            extensionDevelopmentPath: root,
            extensionTestsPath: path.join(__dirname, 'screenshots-scenario.js'),
            launchArgs: [
                workspace,
                `--user-data-dir=${profile}`,
                `--remote-debugging-port=${port}`,
                `--force-device-scale-factor=${SCALE}`,
                '--disable-workspace-trust',
                '--skip-welcome',
                '--skip-release-notes',
                '--disable-updates',
            ],
            extensionTestsEnv: { WORKSPACE_GUIDES_SHOTS_TALK: talk },
        });
    } finally {
        running = false;
        await watcher;
        fs.rmSync(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
    for (const file of made) {
        console.log(`made ${path.relative(root, file)} (${Math.round(fs.statSync(file).size / 1024)} KB)`);
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
