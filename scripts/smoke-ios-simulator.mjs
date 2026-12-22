import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { verifyIOSAppSdk } from './verify-ios-sdk.mjs';

if (process.platform !== 'darwin') throw new Error('The native launch check requires macOS.');
const bundleId = 'com.smartelearning.lexcoria';
const output = resolve('qa-artifacts/ios-simulator-smoke');
const app = resolve('qa-artifacts/ios-simulator/DerivedData/Build/Products/Debug-iphonesimulator/App.app');
if (!existsSync(app)) throw new Error('Run npm run ios:build:simulator first.');
mkdirSync(output, { recursive: true });
const sdkVersions = verifyIOSAppSdk(app, 'iossimulator');
writeFileSync(resolve(output, 'sdk.json'), JSON.stringify({ platform: 'iossimulator', sdkVersions }, null, 2));

function simulator(args, check = true) {
  const result = spawnSync('xcrun', ['simctl', ...args], { encoding: 'utf8', timeout: 180000 });
  if (check && (result.error || result.status !== 0)) throw new Error(`Simulator ${args[0]} failed: ${result.stderr || result.error?.message}`);
  return result;
}

const inventory = JSON.parse(simulator(['list', 'devices', 'available', '--json']).stdout);
const device = Object.values(inventory.devices).flat().find(device => device.isAvailable && device.name.startsWith('iPhone'));
if (!device) throw new Error('Install an iPhone simulator runtime.');
const bootedHere = device.state !== 'Booted';
try {
  if (bootedHere) simulator(['boot', device.udid]);
  simulator(['bootstatus', device.udid, '-b']);
  simulator(['install', device.udid, app]);
  const launch = simulator(['launch', `--stdout=${resolve(output, 'stdout.log')}`, `--stderr=${resolve(output, 'stderr.log')}`, device.udid, bundleId]);
  writeFileSync(resolve(output, 'launch.txt'), launch.stdout);
  const processId = launch.stdout.match(/:\s*(\d+)\s*$/)?.[1];
  if (!processId) throw new Error('The simulator did not return an app process ID.');
  await new Promise(resolve => setTimeout(resolve, 12000));
  const processState = spawnSync('ps', ['-p', processId, '-o', 'pid=,comm='], { encoding: 'utf8' });
  writeFileSync(resolve(output, 'process.txt'), processState.stdout || processState.stderr || 'No process');
  simulator(['io', device.udid, 'screenshot', resolve(output, 'launch.png')]);
  if (processState.status !== 0 || !processState.stdout.includes('App.app/App')) throw new Error('Lexcoria did not survive startup. Inspect the launch evidence.');
  writeFileSync(resolve(output, 'result.json'), JSON.stringify({ bundleId, device: device.name, sdkVersions, processSurvived: true, scope: 'Install and launch only; inspect the screenshot. Gameplay and account services need device testing.' }, null, 2));
  console.log('PASS Lexcoria native install, launch and process survival');
} finally {
  if (bootedHere) simulator(['shutdown', device.udid], false);
}
