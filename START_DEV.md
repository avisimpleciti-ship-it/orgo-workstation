# Starting Development Server

## Option 1: Terminal 1 + Terminal 2 (Recommended for Linux)

### Terminal 1: Start React Dev Server
```bash
npm run react-dev
```

Wait for message: "Compiled successfully!" with "You can now view..."

### Terminal 2: Start Electron (after React is ready)
```bash
sleep 10 && npm run electron
```

---

## Option 2: Single Terminal (All-in-One)
```bash
npm start
```

Note: On Linux, this may have sandbox issues. Use Option 1 if this fails.

---

## Troubleshooting

### "Something is already running on port 3000"
```bash
lsof -i :3000
pkill -f react-scripts
```

### Electron won't launch
```bash
npm run electron -- --no-sandbox --enable-logging
```

### Permission denied: Chrome Sandbox
This is expected on Linux in some environments. Electron is already configured to use `--no-sandbox` in development mode.

---

**Once started:**
1. React dev server runs on http://localhost:3000
2. Electron window opens with your app
3. DevTools (Ctrl+Shift+I) shows console logs and errors
4. Hot reload works for React changes
5. Refresh (Ctrl+R) to reload Electron process

