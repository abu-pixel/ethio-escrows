const path = require('path');
const { app, BrowserWindow } = require('electron');

const APP_TARGET = process.env.ETHIO_ESCROW_DESKTOP_APP === 'admin' ? 'admin' : 'users';
const SERVER_URL =
  process.env.ETHIO_ESCROW_APP_URL ||
  (APP_TARGET === 'admin' ? 'http://localhost:3001' : 'http://localhost:3000');

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 380,
    minHeight: 620,
    title: APP_TARGET === 'admin' ? 'EE Command (Admin)' : 'Ethio-Escrow',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Identify explicitly as Electron desktop-app runtime
  const baseUa = win.webContents.getUserAgent();
  if (!/\bElectron\b/i.test(baseUa)) {
    win.webContents.setUserAgent(`${baseUa} Electron EthioEscrowDesktop/1.0`);
  }

  const distHtml =
    APP_TARGET === 'admin'
      ? path.resolve(__dirname, '..', 'dist-admin', 'admin.html')
      : path.resolve(__dirname, '..', 'dist', 'index.html');

  if (process.env.ETHIO_ESCROW_LOAD_DIST === 'true') {
    win.loadFile(distHtml);
  } else {
    win.loadURL(SERVER_URL);
  }
}

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
