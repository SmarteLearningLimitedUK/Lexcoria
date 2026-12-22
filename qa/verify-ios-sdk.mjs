import assert from 'node:assert/strict';
import { readIOSBuildSdks } from '../scripts/verify-ios-sdk.mjs';

function buildCommand(platform, sdk) {
  return `Load command 8
      cmd LC_BUILD_VERSION
  cmdsize 32
 platform ${platform}
    minos 15.0
      sdk ${sdk}
   ntools 1
     tool LD
  version 1333.0`;
}

assert.deepEqual(readIOSBuildSdks(buildCommand('IOS', '27.0'), 'ios'), ['27.0']);
assert.deepEqual(readIOSBuildSdks(buildCommand('IOSSIMULATOR', '27.2.1'), 'iossimulator'), ['27.2.1']);
assert.deepEqual(readIOSBuildSdks(buildCommand('2', '28.0'), 'ios'), ['28.0']);
assert.throws(() => readIOSBuildSdks(buildCommand('IOS', '26.5'), 'ios'), /uses SDK 26\.5/);
assert.throws(() => readIOSBuildSdks(buildCommand('IOSSIMULATOR', '27.0'), 'ios'), /Expected an ios executable/);
assert.throws(() => readIOSBuildSdks(buildCommand('IOS', 'unknown'), 'ios'), /valid SDK version/);
assert.throws(() => readIOSBuildSdks('Load command 0\n cmd LC_VERSION_MIN_IPHONEOS', 'ios'), /missing LC_BUILD_VERSION/);

const mixedSdk = `${buildCommand('IOS', '27.1')}\nApp (architecture arm64e):\n${buildCommand('IOS', '26.5')}`;
assert.throws(() => readIOSBuildSdks(mixedSdk, 'ios'), /uses SDK 26\.5/);
const legacySlice = `${buildCommand('IOS', '27.1')}\nApp (architecture arm64e):\nLoad command 8\n cmd LC_VERSION_MIN_IPHONEOS`;
assert.throws(() => readIOSBuildSdks(legacySlice, 'ios'), /missing LC_BUILD_VERSION/);
console.log('PASS signed-archive and simulator SDK parsing fixtures, including mixed-architecture SDK rejection');
