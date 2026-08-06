// post-job.js

document.getElementById('postJobForm').addEventListener('submit', function(e) {
    e.preventDefault();

    const jobTitle = document.getElementById('jobTitle').value.trim();
    const description = document.getElementById('description').value.trim();
    const category = document.getElementById('category').value;
    const location = document.getElementById('location').value.trim();
    const budget = document.getElementById('budget').value;

    if (!jobTitle || !description || !category || !location || !budget) {
        alert("Please fill in all fields");
        return;
    }

    const user = firebase.auth().currentUser;

    if (!user) {
        alert("Please login first");
        window.location.href = "login.html";
        return;
    }

    // Save job to Firestore
    firebase.firestore().collection("jobs").add({
        title: jobTitle,
        description: description,
        category: category,
        location: location,
        budget: parseFloat(budget),
        postedBy: user.uid,
        postedByEmail: user.email,
        status: "open",
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
    })
    .then(() => {
        alert("✅ Job Posted Successfully!");
        window.location.href = "index.html";
    })
    .catch((error) => {
        alert("Error posting job: " + error.message);
    });
});