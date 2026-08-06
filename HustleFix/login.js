// login.js

document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value.trim();

    const emailError = document.getElementById('emailError');
    const passwordError = document.getElementById('passwordError');

    // Reset errors
    emailError.style.display = 'none';
    passwordError.style.display = 'none';

    let isValid = true;

    // Email Validation
    if (!email) {
        emailError.textContent = "Email is required";
        emailError.style.display = 'block';
        isValid = false;
    } else if (!email.includes('@') || !email.includes('.')) {
        emailError.textContent = "Please enter a valid email address";
        emailError.style.display = 'block';
        isValid = false;
    }

    // Password Validation
    if (!password) {
        passwordError.textContent = "Password is required";
        passwordError.style.display = 'block';
        isValid = false;
    } else if (password.length < 6) {
        passwordError.textContent = "Password must be at least 6 characters";
        passwordError.style.display = 'block';
        isValid = false;
    }

    if (isValid) {
        // Success - For demo purposes
        alert("✅ Login Successful!\n\nWelcome to Hustle Fix!");
        
        // In real app, you would redirect after actual authentication
        // window.location.href = "index.html";
    }
});