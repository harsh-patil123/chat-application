# Antigravity Real-Time Chat Monorepo

A production-quality, real-time chat application featuring a Node.js + Socket.io + Express backend and an Expo-managed React Native mobile client.

## Repository Architecture

This is a monorepo structured as follows:

```
├── backend/                # Node.js + Express + Socket.io + MongoDB API
│   ├── src/
│   │   ├── config/         # Database and environment configurations
│   │   ├── controllers/    # Express REST API controllers
│   │   ├── middleware/     # Request logger, auth guards, error handlers
│   │   ├── models/         # User and Message schemas with dynamic fallback Proxy
│   │   ├── routes/         # Auth and Message router paths
│   │   ├── sockets/        # Socket.io connection lifecycle & action listeners
│   │   ├── utils/          # Token and JWT helpers
│   │   └── server.js       # App entry point
│   ├── .env.example
│   └── package.json
│
└── mobile/                 # React Native App built with Expo
    ├── src/
    │   ├── components/     # UI components (bubbles, inputs, typing indicators)
    │   ├── context/        # React Context providers (Auth, Socket)
    │   ├── screens/        # Screen views (LoginScreen, ChatScreen)
    │   ├── services/       # Axios and API configs
    │   └── utils/          # Storage helpers (AsyncStorage)
    ├── App.js              # Routing and Root Navigation
    ├── app.json            # Expo project configurations
    ├── eas.json            # Expo Application Services profiles for APK builds
    └── package.json
```

---

## Design Decisions

1. **Expo Managed Workflow:** Selected for rapid development and smooth deployment. Expo abstracts away localized Android Studio and CocoaPods environments, allowing unified builds in the cloud via Expo Application Services (EAS).
2. **MongoDB Mongoose & In-Memory Fallback:** MongoDB is the production standard for handling high-volume write operations like chat logs. To make local developer onboarding instant, we built a **dynamic Proxy model fallback** that shifts to memory arrays if MongoDB is unreachable, requiring zero local database setup.
3. **CORS for Expo Go Network:** CORS is configured to open connections globally (`*`) for development. This allows physical devices running Expo Go on the same local Wi-Fi to hook directly into local developer server ports.
4. **JWT Handshake Authentication:** Socket connections are secured during handshake initialization using JWT token checks. This prevents unauthorized connections and ties socket IDs directly to authenticated usernames.
5. **REST vs. Socket Separation:** Message posting is performed via **HTTP POST** for robust, immediate confirmation, while message delivery is broadcast in real time to all connected sockets via a `message:new` event.
6. **Unified Unicode Status Ticks:** Instead of adding heavy graphic vector-font dependencies, we use system-level Unicode characters (`✓` and `✓✓`) styled colorfully to denote Message Delivery States.

---

## Environment Variables

### Backend (`backend/.env`)
Create a `.env` file in the `backend/` directory:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/realtime-chat # Leave empty to use In-Memory DB
JWT_SECRET=super-secret-key-change-in-production
```

### Mobile (`mobile/.env`)
Create a `.env` file in the `mobile/` directory:
```env
# For local Android emulator, use: http://10.0.2.2:5000
# For local iOS emulator, use: http://localhost:5000
# For physical devices (Expo Go), use your machine's network IP: e.g., http://192.168.1.100:5000
EXPO_PUBLIC_API_URL=http://localhost:5000
```

---

## Getting Started (Local Development)

### 1. Start the Backend
Navigate to the `backend/` directory, install packages, and boot the server:
```bash
cd backend
npm install
npm start
```
*Note: If local MongoDB is not running, the console will output a warning and automatically activate the memory database.*

### 2. Verify with Integration Tests
While the backend is running, verify all endpoints and socket events in isolation:
```bash
cd backend
node src/utils/testSocket.js
```

### 3. Start the Mobile Client
Navigate to the `mobile/` directory, install dependencies, and start the Expo dev server:
```bash
cd mobile
npm install
npm start
```
Use the QR code in the terminal to open the app on your physical device using the **Expo Go** app (iOS/Android), or press `a` to run it in an Android Emulator.

---

## Assumptions Made
1. **Dummy Auth:** Login is username-only. No password validations are implemented.
2. **Single Global Chat Room:** All connected users join a single shared channel. Direct DMs or private groups are not covered.
3. **No Message Persistence in Client State:** Chat history is fetched once from the REST API `/api/messages` on mount. Subsequent real-time messages are stored in memory and are not persisted to client-side storage (e.g. SQLite/AsyncStorage).

---

## Building the Android APK via EAS

To compile the application into a standalone Android APK (without needing native Android build tools on your computer), we use **EAS Build**.

### Prerequisite Checks
1. Make sure you have an Expo Account. If not, register at [expo.dev](https://expo.dev).
2. Install EAS CLI globally:
   ```bash
   npm install -g eas-cli
   ```
3. Log in to your Expo account in the terminal:
   ```bash
   eas login
   ```
4. Configure your API endpoint for production: Update `mobile/.env` with your deployed backend server's URL (e.g. `https://your-backend.railway.app`) so the built APK knows where to connect.

### Build Commands
Navigate to the `mobile/` directory and execute:
```bash
# Link the project to your Expo account (only needed the first time)
eas project:init

# Build the Android APK using the preview profile configured in eas.json
eas build -p android --profile preview
```

### What Happens During the Build?
- EAS CLI compresses and uploads the mobile folder.
- A virtual cloud runner builds your React Native assets and compiles the Android package.
- Since the profile is set to `preview` with `"buildType": "apk"`, it generates an installable `.apk` file instead of a Google Play `.aab` bundle.
- Once the build is done, EAS CLI will output a QR code and a direct download URL. Scan the QR code or visit the link on your Android device to install the APK!
#
