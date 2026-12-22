import { chromium, webkit } from 'playwright';
import { installIOSAccountFixture } from './ios-account-fixture';

for (const engine of [chromium, webkit]) {
  const launch = engine.launch.bind(engine);
  engine.launch = async options => {
    const browser = await launch(options);
    const createContext = browser.newContext.bind(browser);
    browser.newContext = async options => {
      const context = await createContext(options);
      await installIOSAccountFixture(context, 'barratt');
      await context.addInitScript({ content: 'window.__name ??= target => target;' });
      return context;
    };
    browser.newPage = async options => {
      const context = await browser.newContext(options);
      return context.newPage();
    };
    return browser;
  };
}
