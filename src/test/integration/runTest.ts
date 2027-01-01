/**
 * Starts a separate copy of VS Code with the extension loaded and runs `index.ts` inside it.
 *
 * The copy is downloaded once into `.vscode-test/` and has its own settings and extensions, so it does not touch
 * the VS Code you work in. The sample workspace is copied to a temporary folder first, because the tests write
 * answers files into it.
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { runTests } from '@vscode/test-electron';

async function main(): Promise<void> {
    const extensionDevelopmentPath = path.resolve(__dirname, '..', '..', '..');
    const extensionTestsPath = path.resolve(__dirname, 'index');
    const workspace = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-guides-test-'));
    fs.cpSync(path.join(extensionDevelopmentPath, 'test-fixtures', 'workspace'), workspace, { recursive: true });
    try {
        await runTests({
            extensionDevelopmentPath,
            extensionTestsPath,
            launchArgs: [workspace, '--disable-workspace-trust', '--skip-welcome', '--skip-release-notes', '--disable-updates'],
            extensionTestsEnv: { WORKSPACE_GUIDES_TEST_WORKSPACE: workspace },
        });
    } finally {
        fs.rmSync(workspace, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
