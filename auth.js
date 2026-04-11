import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    sendEmailVerification,
    signOut,
    GoogleAuthProvider,
    signInWithPopup
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyBSEFF7N-3wRtwBCBPLsNYtfGL6Pcb5zxc",
    authDomain: "travel-together-1a76c.firebaseapp.com",
    projectId: "travel-together-1a76c",
    storageBucket: "travel-together-1a76c.firebasestorage.app",
    messagingSenderId: "324149137313",
    appId: "1:324149137313:web:636b32e541c5c71462c5e0"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

// Animation logic
const signUpButton = document.getElementById('signUp');
const signInButton = document.getElementById('signIn');
const container = document.getElementById('container');

signUpButton.addEventListener('click', () => container.classList.add("right-panel-active"));
signInButton.addEventListener('click', () => container.classList.remove("right-panel-active"));

// Helper to show verification screen
const showVerificationScreen = (email) => {
    // Hide forms and overlays
    document.querySelector('.sign-up-container').style.display = 'none';
    document.querySelector('.sign-in-container').style.display = 'none';
    document.querySelector('.overlay-container').style.display = 'none';

    // Show verification message
    const screen = document.getElementById('verification-screen');
    const msg = document.getElementById('verify-msg');
    screen.style.display = 'flex';
    msg.innerText = `We have sent you a verification email to ${email}. Please verify it and log in.`;
};

// --- GOOGLE SIGN IN ---
const handleGoogle = async () => {
    try {
        const result = await signInWithPopup(auth, provider);
        // Google accounts are usually pre-verified, so we can go straight to dashboard
        window.location.href = "dashboard.html";
    } catch (error) {
        alert(error.message);
    }
};
document.getElementById('googleSignIn').addEventListener('click', handleGoogle);
document.getElementById('googleSignUp').addEventListener('click', handleGoogle);


// --- REGISTRATION LOGIC ---
document.getElementById('signUPForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('upEmail').value;
    const password = document.getElementById('upPassword').value;

    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await sendEmailVerification(auth.currentUser);
        await signOut(auth); // Sign out immediately as per your requirement
        showVerificationScreen(email);
    } catch (error) {
        alert("Registration Error: " + error.message);
    }
});


// --- LOGIN LOGIC ---
document.getElementById('signINForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('inEmail').value;
    const password = document.getElementById('inPassword').value;

    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        if (user.emailVerified) {
            window.location.href = "dashboard.html";
        } else {
            showVerificationScreen(user.email);
            await signOut(auth);
        }
    } catch (error) {
        alert("Login failed: " + error.message);
    }
});