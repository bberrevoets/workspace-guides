// The two checks of the release workflow (.github/workflows/release.yml). Neither builds or publishes anything.
//
//   node tools/release.js check <tag>   Before publishing: is this release what the repository says it is?
//   node tools/release.js signin        Does the Marketplace accept this repository and workflow? (GitHub Actions only)
//
// Publishing uses no stored token. The Marketplace trusts a named workflow in a named GitHub repository: the Trusted
// Publishing policy of the publisher, made once on https://marketplace.visualstudio.com/manage. "signin" asks for the
// same short-lived credential that `vsce publish --oidc` asks for, and throws it away.
const path = require('node:path');

const manifest = require(path.join(__dirname, '..', 'package.json'));

/** Stops with a message that GitHub shows as an error on the run's page. */
function fail(message) {
    console.error(process.env.GITHUB_ACTIONS ? `::error::${message}` : message);
    process.exit(1);
}

function check(tag) {
    if (!tag) {
        fail('Give the tag of the release: node tools/release.js check v1.2.3');
    }
    const expected = `v${manifest.version}`;
    if (tag !== expected) {
        fail(
            `The release has the tag "${tag}", but package.json says version ${manifest.version}: the tag must be "${expected}". ` +
                'Nothing was published. Delete the release and its tag, and make it again with the right tag.',
        );
    }
    // The packaging tool does not look at this line (it is npm's): this check is what makes it a lock.
    if (manifest.private === true) {
        fail(
            'package.json still has "private": true, the lock against publishing by accident. Nothing was published. ' +
                'Take the line out in a pull request, then make the release again.',
        );
    }
    console.log(`Release ${tag} matches package.json, and the lock against publishing is out.`);
}

async function signin() {
    if (!process.env.GITHUB_ACTIONS) {
        fail('The sign-in check only works inside GitHub Actions: start the workflow "Release" by hand on GitHub.');
    }
    let getOIDCCredential;
    try {
        // Not part of the packaging tool's public interface: it is the very code `vsce publish --oidc` signs in with.
        ({ getOIDCCredential } = require('@vscode/vsce/out/oidc'));
    } catch (error) {
        fail(`The sign-in code of @vscode/vsce was not found where version 4.1 has it (out/oidc): ${error.message}`);
    }
    let credential;
    try {
        credential = await getOIDCCredential(manifest.publisher);
    } catch (error) {
        fail(
            `The Marketplace refused the sign-in for publisher "${manifest.publisher}": ${error.message} ` +
                'Check the Trusted Publishing policy of the publisher: repository owner, repository and workflow file ' +
                'name must match this run exactly, and the field Environment must be empty.',
        );
    }
    console.log(`::add-mask::${credential}`);
    console.log(`The Marketplace sign-in works for publisher "${manifest.publisher}". Nothing was built or published.`);
}

const [command, argument] = process.argv.slice(2);
if (command === 'check') {
    check(argument);
} else if (command === 'signin') {
    signin();
} else {
    fail('Usage: node tools/release.js check <tag> | node tools/release.js signin');
}
