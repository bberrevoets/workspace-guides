// Makes build/playground: a fresh copy of the sample guides in test-fixtures/workspace, for the window that F5 starts.
// The sample guides store something as soon as they load, so that window must not open the real fixtures: it would
// write answers files into them, and the integration test copies the fixtures as they are.
// Run: npm run playground (the launch configuration "Run Extension" runs it before it starts).
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = path.join(root, 'test-fixtures', 'workspace');
const target = path.join(root, 'build', 'playground');

try {
    // Away with what is in the copy of last time, and everything that was ticked in it: every start is from the
    // fixtures. The folder itself stays: while a window of an earlier F5 is open on it, Windows refuses to remove
    // it (EPERM), but what is inside can go.
    fs.mkdirSync(target, { recursive: true });
    for (const name of fs.readdirSync(target)) {
        fs.rmSync(path.join(target, name), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
    fs.cpSync(source, target, { recursive: true });
} catch (error) {
    console.error(`build/playground could not be made fresh: ${error instanceof Error ? error.message : error}`);
    console.error('Is a program still using a file in it? Close the window of an earlier F5 and try again.');
    process.exit(1);
}
console.log('build/playground: a fresh copy of test-fixtures/workspace');
