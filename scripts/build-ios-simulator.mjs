import { spawnSync } from 'node:child_process';
import { verifySelectedSimulatorSdk } from './verify-ios-sdk.mjs';

if (process.platform !== 'darwin') throw new Error('The iOS simulator build requires macOS with Xcode 27 or later.');

console.log(`Building with iOS Simulator SDK ${verifySelectedSimulatorSdk()}`);

const result = spawnSync('xcodebuild', [
  '-project', 'native/ios/App/App.xcodeproj',
  '-scheme', 'App',
  '-configuration', 'Debug',
  '-sdk', 'iphonesimulator',
  '-destination', 'generic/platform=iOS Simulator',
  '-derivedDataPath', 'qa-artifacts/ios-simulator/DerivedData',
  'CODE_SIGNING_ALLOWED=NO',
  'CODE_SIGNING_REQUIRED=NO',
  'build',
], { stdio: 'inherit', timeout: 1800000 });

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
