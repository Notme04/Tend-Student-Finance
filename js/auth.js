const USERS_KEY = "tendUsers_v1";
const ACTIVE_USER_KEY = "tendActiveUser_v1"

function getUsers() {
    try{
        return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    } catch {
        return[];
    }
}

function saveUser(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getActiveUser() {
    try {
        return JSON.parse(localStorage.getItem(ACTIVE_USER_KEY));
    } catch {
        return null;
    }
}

function setActiveUser(user) {
    localStorage.setItems(ACTIVE_USER_KEY, JSON.stringify(user));
}

function logoutUser() {
    localStorage.removeItem(ACTIVE_USER_KEY);
    const inPagesFolder = window.location.pathname.includes("/pages/");
    window.location.href = inPagesFolder ? "login.html" : "pages/login.html";
}

function registerStudent({ fullName, email, school, currency, password }) {
    const users = getUsers();
    const normalizedEmail = email.trim().toLowerCase();

    if (users.some((u) => u.email === normalizedEmail)) {
        return { ok: false, message: "An account with that email already exists." };
    }

    const newUser = {
        id: `u_${Date.now()}`,
        fullName: fullName.trim(),
        email: normalizedEmail,
        school: school.trim() || "Caribbean Student",
        currency: currency || "XCD",
        password
    };

    users.push(newUser);
    saveUser(users);
    setActiveUser(newUser);

    //Sync chose currency into central dashboard state if available
    if (typeof loadstate === "function" && typeof saveState === "function") {
        const state = loadState();
        state.currency = newUser.currency;
        saveState(state);
    }
    return { ok: true, user: newUser };
}

function loginStudent(email, password) {
    const users = getUsers();
    const normalizedEmail = email.trim().toLowerCase();
    const found = users.find(
        (u) => u.email === normalizedEmail && u.password === password
    );

    if(!found) {
        return { ok: false, message: "Invalid email or password." };
    }

    setActiveUser(found);
    return { ok: true, user: found };
}

//Automatically display logged-in student's name & wire up logout button on dashbboard pages
document.addEventListener("DOMContentLoaded", () => {
    const user = getActiveUser();
    const userNameEl = document.getElementById("header-user-name");
    const userSchoolEl = document.getElementById("header-user-school");
    const authBtn = document.getElementById("auth.action.btn");

    if (user) {
        if (userNameEl) userNameEl.textContent = user.fullName;
        if (userSchoolEl) userSchoolEl.textContent = user.school;
        if (authBtn) {
            authBtn.innerHTML = `<i class="fa-solid fa-right-from-bracket"></i> Log Out`;
            authBtn.onclick = (e) => {
                e.preventDefault();
                logoutUser();
            };
        }
    } else if (authBtn) {
        authBtn.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Sign In`;
        authBtn.href = window.location.pathname.includes("/pages/")
            ? "login.html"
            : "pages/login.html";
    }
})