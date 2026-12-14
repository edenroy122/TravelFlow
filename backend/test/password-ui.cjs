const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium, expect } = require('@playwright/test');

(async () => {
  let vite, browser;
  try {
    const root = path.resolve(__dirname, '../../frontend');
    const { createServer } = await import(pathToFileURL(path.join(root, 'node_modules/vite/dist/node/index.js')).href);
    vite = await createServer({root,configFile:path.join(root,'vite.config.js'),server:{port:5196,strictPort:true}});
    await vite.listen();
    const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
    browser = await chromium.launch({headless:true,...(fs.existsSync(edge) ? {executablePath:edge} : {})});
    const page = await browser.newPage();
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
    await page.goto('http://localhost:5196/login');
    await expect(page.getByRole('link', {name:'Forgot your password?'})).toHaveCount(0);
    const password = page.locator('input[name="password"]');
    await password.fill('Welcome1!');
    await expect(password).toHaveAttribute('type','password');
    await page.getByRole('button',{name:'Show password',exact:true}).click();
    await expect(password).toHaveAttribute('type','text');
    await expect(password).toHaveValue('Welcome1!');
    await page.getByRole('button',{name:'Hide password',exact:true}).click();
    await expect(password).toHaveAttribute('type','password');
    await page.goto('http://localhost:5196/reset-password');
    const newPassword = page.locator('input[name="newPassword"]');
    await newPassword.fill('welcome1!');
    if (await newPassword.evaluate(input => input.checkValidity())) throw new Error('Lowercase-only password was accepted');
    await newPassword.fill('Welcome1!');
    if (!await newPassword.evaluate(input => input.checkValidity())) throw new Error('Valid password was rejected');
    await page.getByRole('button',{name:'Show new password',exact:true}).click();
    await expect(newPassword).toHaveAttribute('type','text');
    console.log('PASS: login has no forgot-password link; password visibility preserves values; new passwords require a capital letter.');
  } finally {
    if (browser) await browser.close();
    if (vite) await vite.close();
  }
})().catch(error => {console.error(error);process.exitCode=1;});
