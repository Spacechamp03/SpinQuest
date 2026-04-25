# 🎡 SpinQuest — Live Multiplayer Wheel Game

A fully animated, real-time multiplayer quiz wheel game. Host from one device, players join from any browser. Built for GitHub Pages + Firebase.

---

## 🚀 How Hosting Works

**Yes, this works on GitHub Pages!** Here's the setup:

- **GitHub Pages** hosts the HTML/CSS/JS files (free, static)
- **Firebase Realtime Database** handles all real-time syncing between devices (free tier is generous — 1GB storage, 10GB/month transfer)
- No servers, no Node.js, no backend to maintain

---

## 📋 Setup Guide

### Step 1 — Firebase Setup (10 minutes, free)

1. Go to [https://console.firebase.google.com](https://console.firebase.google.com)
2. Click **"Add project"** → give it a name (e.g. `spinquest-game`)
3. Disable Google Analytics if you don't need it → click **"Create project"**
4. Once created, click the **`</>` Web** icon to add a web app
5. Give it a nickname (e.g. `SpinQuest`) → click **"Register app"**
6. You'll see a config object like this — **copy it**:

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "your-project.firebaseapp.com",
  databaseURL: "https://your-project-default-rtdb.firebaseio.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123:web:abc123"
};
```

7. In the Firebase console left sidebar, go to **Build → Realtime Database**
8. Click **"Create Database"** → choose a region → start in **Test mode** (you can add rules later)

### Step 2 — Add Your Config

Open `js/firebase-config.js` and replace the placeholder values with your actual config:

```js
const firebaseConfig = {
  apiKey: "YOUR_REAL_API_KEY",          // ← paste your values here
  authDomain: "your-project.firebaseapp.com",
  databaseURL: "https://your-project-default-rtdb.firebaseio.com",
  projectId: "your-project",
  storageBucket: "your-project.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123:web:abc123"
};
```

### Step 3 — Set Firebase Security Rules (Recommended)

In Firebase Console → Realtime Database → Rules, paste:

```json
{
  "rules": {
    "rooms": {
      "$roomCode": {
        ".read": true,
        ".write": true,
        ".indexOn": ["status", "createdAt"]
      }
    }
  }
}
```

This allows anyone with a room code to read/write. For production, you'd tighten this.

### Step 4 — Deploy to GitHub Pages

1. Create a new GitHub repository (public or private)
2. Upload all files keeping the folder structure:
   ```
   index.html
   css/style.css
   js/firebase-config.js
   js/app.js
   README.md
   ```
3. Go to your repo's **Settings → Pages**
4. Under **Source**, select **"Deploy from a branch"**
5. Choose **main** branch, **/ (root)** folder → click **Save**
6. Your site will be live at `https://yourusername.github.io/your-repo-name`

---

## 🎮 How to Play

### As Host:
1. Open your GitHub Pages URL
2. Click **"Host a Game"**
3. A room code is generated automatically
4. Go to the **Questions** tab to add questions:
   - **Multiple Choice** — 4 options, pick the correct one
   - **True / False** — pick which answer is correct
   - **Poll** — no correct answer, everyone votes
   - Set bonus entries (1–3) for correct answers
5. Go to the **Prize** tab to set a prize (optional):
   - Upload a prize image
   - Add a title and description
6. Share the link/code with players (shown in **Players** tab)
7. Click **"Launch Game 🚀"** when ready

### In-Game Host Controls (sidebar):
- **Next Question ▶** — sends the next question to all players' screens, starts the 20-second timer
- **🎡 Spin Wheel!** — spins the wheel (players with more correct answers have more wheel segments = higher chance of winning)
- **🏆 Reveal Prize!** — shows the prize reveal screen with confetti on everyone's device

### As Player:
1. Go to the same URL
2. Click **"Join a Game"**
3. Enter the room code and your name
4. Answer questions as they appear — each correct answer adds entries to the wheel
5. Watch the wheel spin and see who wins!

---

## ✨ Features

- 🎡 **Animated spin wheel** — smooth easing, winner determined by weighted entries
- 🧠 **3 question types** — Multiple Choice, True/False, Polls
- ⚖️ **Weighted wheel** — correct answers = more chances to win (configurable 1–3 bonus entries)
- 🏆 **Prize reveal** — upload a prize image, triggers confetti on all devices
- 🌙 **Dark/Light mode** — persists between sessions
- 📱 **Mobile friendly** — works on phones and tablets
- 🔗 **Shareable join links** — `?room=CODE` auto-fills the room code
- ⏱️ **20-second question timer** — visual countdown bar, auto-reveals on timeout
- 📊 **Live answer stats** — bar chart shows vote distribution after each question
- 🎨 **Full animations** — screen transitions, confetti, player join animations, wheel glow

---

## 🔧 Customization

**Change question timer:** In `js/app.js`, find `const QUESTION_TIME = 20;` and change the number (seconds).

**Change wheel colors:** Find `const WHEEL_COLORS = [...]` in `app.js` to customize the color palette.

**Add more question time weights:** In the `addQuestion` function, modify the `<select id="q-weight">` options in `index.html`.

---

## 🛡️ Firebase Rules (Production)

For a production game, consider adding authentication or restricting writes:

```json
{
  "rules": {
    "rooms": {
      "$roomCode": {
        ".read": true,
        ".write": "newData.exists()",
        "players": {
          "$playerId": {
            ".write": "auth == null || $playerId.beginsWith('p_')"
          }
        }
      }
    }
  }
}
```

---

## 📁 File Structure

```
spinquest/
├── index.html              — All screens (lobby, setup, game, player, prize)
├── css/
│   └── style.css           — Full design system, dark/light mode, animations
├── js/
│   ├── firebase-config.js  — Your Firebase credentials (edit this!)
│   └── app.js              — All game logic, wheel drawing, Firebase sync
└── README.md               — This file
```

---

## 💡 Tips

- The host sees the **sidebar + wheel/question display**; players see a **simplified answer view**
- You can spin the wheel **multiple times** — e.g., once per round
- If a player disconnects, they're removed from Firebase automatically (`.onDisconnect()`)
- Rooms are not automatically deleted — you can add a cleanup function or Firebase TTL rules
- For large groups (20+ players), the wheel segments get small — consider a "top N players" filter in future

---

## 🐛 Troubleshooting

**Players can't join:**
- Check Firebase config values are correct
- Verify the database URL format: `https://YOUR_PROJECT-default-rtdb.firebaseio.com`
- Make sure Realtime Database is created (not just Firestore)
- Check browser console for errors

**Wheel doesn't spin:**
- Need at least 1 player in the room
- Check that Firebase write rules allow updates

**Prize image not showing on player devices:**
- Images are stored as base64 in Firebase — large images may hit the 10MB per-node limit
- Compress images before uploading, or use a smaller image

---

Built with ❤️ using vanilla JS, Firebase Realtime Database, and GitHub Pages.
