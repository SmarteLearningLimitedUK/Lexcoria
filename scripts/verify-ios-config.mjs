import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { readIOSReleaseEnv, validateIOSReleaseConfig } from './ios-release-config.mjs';
import { minimumIOSVersion } from './verify-ios-sdk.mjs';

const read = path => readFile(path, 'utf8');
const config = JSON.parse(await read('native/ios/App/App/capacitor.config.json'));
assert.equal(config.appId, 'com.smartelearning.lexcoria');
assert.equal(config.appName, 'Lexcoria');
assert.equal(config.webDir, 'dist-ios');
assert.equal(config.ios.path, 'native/ios');
assert.equal(config.ios.contentInset, 'never');
assert.equal(config.server?.url, undefined, 'The app must load bundled game assets');
assert.equal(config.server?.appStartPath, undefined, 'Launch must resolve the bundled index.html');
assert.equal(config.server?.cleartext, undefined);
assert.equal(config.server?.allowNavigation, undefined);
await stat('native/ios/App/App/public/index.html');
const publicRoot = await readdir('native/ios/App/App/public');
assert.ok(!publicRoot.includes('reference-assets'), 'Design references are not part of the iOS package');

const project = await read('native/ios/App/App.xcodeproj/project.pbxproj');
assert.ok(project.includes('PRODUCT_BUNDLE_IDENTIFIER = com.smartelearning.lexcoria;'));
const deploymentTargets = Array.from(project.matchAll(/IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/g), ([, target]) => target);
assert.deepEqual([...new Set(deploymentTargets)], [minimumIOSVersion], 'The native project and target configurations must share the iOS minimum');
const iconDirectory = 'native/ios/App/App/Assets.xcassets/AppIcon.appiconset';
const iconCatalog = JSON.parse(await read(`${iconDirectory}/Contents.json`));
const appIcon = iconCatalog.images.find(image => image.platform === 'ios' && image.size === '1024x1024');
assert.ok(appIcon?.filename, 'An iOS 1024 × 1024 app icon is required');
const png = await readFile(`${iconDirectory}/${appIcon.filename}`);
assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'Expected a PNG for the iOS icon');
assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [1024, 1024, 2], 'Expected a 1024 × 1024 RGB icon');
const info = await read('native/ios/App/App/Info.plist');
assert.match(info, /<key>CFBundleDisplayName<\/key>\s*<string>Lexcoria<\/string>/);
assert.match(info, /<key>UILaunchStoryboardName<\/key>\s*<string>LaunchScreen<\/string>/, 'SDK 27 builds require a declared launch screen');
assert.ok(project.includes('LaunchScreen.storyboard in Resources'), 'The native project must bundle the launch storyboard');
await stat('native/ios/App/App/Base.lproj/LaunchScreen.storyboard');
assert.ok(info.includes('UIInterfaceOrientationPortrait'));
assert.ok(info.includes('UIInterfaceOrientationLandscapeLeft'));
assert.ok(info.includes('UIInterfaceOrientationLandscapeRight'));
assert.ok(!info.includes('NSAllowsArbitraryLoads'));
assert.match(info, /<key>NSMicrophoneUsageDescription<\/key>\s*<string>[^<]+<\/string>/);
const scene = await read('native/ios/App/App/SceneDelegate.swift');
assert.ok(!scene.includes('UIWindow(windowScene:'), 'UIKit must create only one game web view');
assert.ok(scene.includes('prefersStatusBarHidden'));
assert.ok(scene.includes('WKScriptMessageHandler') && scene.includes('name: "haptics"'));
const packages = await read('native/ios/App/CapApp-SPM/Package.swift');
assert.ok(packages.includes('CapacitorApp'));
const lock = JSON.parse(await read('package-lock.json'));
const nativeVersion = lock.packages['node_modules/@capacitor/ios'].version;
assert.ok(packages.includes(`exact: "${nativeVersion}"`), 'Swift and npm must use the same Capacitor iOS version');

if (process.argv.includes('--release')) {
  validateIOSReleaseConfig(readIOSReleaseEnv());
}
console.log('PASS Lexcoria iOS identity, icon, deployment target, bundled assets, native scene, orientations and Swift packages');
