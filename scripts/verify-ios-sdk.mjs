import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const minimumSdk = 27;
export const minimumIOSVersion = '16.4';
const lexcoriaBundleId = 'com.smartelearning.lexcoria';
const platformCodes = { ios: '2', iossimulator: '7' };

function requireMinimumSdk(version, source) {
  assert.match(version, /^\d+(?:\.\d+){0,2}$/, `${source} did not report a valid SDK version`);
  assert.ok(Number(version.split('.')[0]) >= minimumSdk, `${source} uses SDK ${version}. Use the iOS ${minimumSdk} SDK or later.`);
  return version;
}

export function readIOSBuildSdks(loadCommands, platform) {
  assert.ok(Object.hasOwn(platformCodes, platform), `Unsupported iOS build platform ${platform}`);
  assert.doesNotMatch(loadCommands, /^\s*cmd\s+LC_VERSION_MIN_\w+\s*$/m, 'An executable slice is missing LC_BUILD_VERSION');
  const buildCommands = loadCommands.split(/^\s*Load command \d+\s*$/m)
    .filter(command => /^\s*cmd\s+LC_BUILD_VERSION\s*$/m.test(command));
  assert.ok(buildCommands.length, 'The executable is missing LC_BUILD_VERSION');

  return buildCommands.map(command => {
    const recordedPlatform = command.match(/^\s*platform\s+(\S+)/m)?.[1].toLowerCase();
    assert.ok(recordedPlatform === platform || recordedPlatform === platformCodes[platform],
      `Expected an ${platform} executable, found ${recordedPlatform ?? 'no platform'}`);
    const sdkVersion = command.match(/^\s*sdk\s+(\S+)/m)?.[1] ?? '';
    return requireMinimumSdk(sdkVersion, 'The executable');
  });
}

function readCommand(command, args) {
  return execFileSync(command, args, { encoding: 'utf8', timeout: 30000 }).trim();
}

function readPlistValue(plist, key) {
  return readCommand('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', plist]);
}

export function verifySelectedSimulatorSdk() {
  const version = readCommand('/usr/bin/xcrun', ['--sdk', 'iphonesimulator', '--show-sdk-version']);
  return requireMinimumSdk(version, 'Selected Xcode');
}

export function verifyIOSAppSdk(app, platform) {
  const info = join(app, 'Info.plist');
  assert.equal(readPlistValue(info, 'CFBundleIdentifier'), lexcoriaBundleId, 'Expected the Lexcoria app bundle');
  assert.equal(readPlistValue(info, 'MinimumOSVersion'), minimumIOSVersion, 'Unexpected Lexcoria deployment target');
  const executable = readPlistValue(info, 'CFBundleExecutable');
  assert.ok(executable && basename(executable) === executable && executable !== '.' && executable !== '..',
    'Invalid CFBundleExecutable in the app Info.plist');
  const loadCommands = readCommand('/usr/bin/xcrun', ['vtool', '-show-build', join(app, executable)]);
  return readIOSBuildSdks(loadCommands, platform);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const archive = process.argv[2];
  assert.ok(process.argv.length === 3 && archive?.toLowerCase().endsWith('.xcarchive'),
    'Usage: node scripts/verify-ios-sdk.mjs /path/to/Lexcoria.xcarchive');
  assert.equal(process.platform, 'darwin', 'Signed archive verification requires macOS with Xcode installed');
  const archivePath = resolve(archive);
  const appPath = readPlistValue(join(archivePath, 'Info.plist'), 'ApplicationProperties.ApplicationPath');
  assert.match(appPath, /^Applications\/[^/]+\.app$/, 'Expected an iOS application in the Xcode archive');
  const app = join(archivePath, 'Products', appPath);
  const sdkVersions = verifyIOSAppSdk(app, 'ios');
  readCommand('/usr/bin/codesign', ['--verify', '--strict', app]);
  console.log(`PASS signed Lexcoria archive built with iOS SDK ${sdkVersions.join(', ')}`);
}
