async function addProject(event) {
  event.preventDefault();

  // Buat formData secara manual
  const formData = new FormData();
  formData.append("projectname", document.getElementById("projectname").value);
  formData.append("description", document.getElementById("description").value);
  formData.append("techstack", document.getElementById("techstack").value);
  formData.append("image", document.getElementById("inputProjectImage").files[0]);

  try {
    const response = await fetch("/project", {
      method: "POST",
      body: formData,
    });

    if (!response.ok) throw new Error("Gagal menambahkan project");

    alert("✅ Project berhasil ditambahkan!");
    document.getElementById("projectForm").reset();
    await renderProjects();
  } catch (err) {
    console.error("Error saat tambah project:", err);
    alert("Terjadi kesalahan saat menambahkan project");
  }
}

// Render project dari database
async function renderProjects() {
  try {
    const response = await fetch("/projects");
    const projects = await response.json();

    const list = document.getElementById("projectList");
    list.innerHTML = "";

    projects.forEach((p) => {
      list.innerHTML += `
        <div class="col-md-4">
          <div class="card h-100 shadow-sm">
            ${p.image ? `<img src="/uploads/${p.image}" class="card-img-top" alt="${p.projectname}">` : ""}
            <div class="card-body">
              <h5 class="card-title">${p.projectname}</h5>
              <p class="card-text">${p.description}</p>
              <div class="mt-3 d-flex flex-wrap gap-2">${techstackBadges}</div>
            </div>
          </div>
        </div>
      `;
    });
  } catch (err) {
    console.error("Gagal ambil data project:", err);
  }
}

document.getElementById("projectForm").addEventListener("submit", addProject);

renderProjects();