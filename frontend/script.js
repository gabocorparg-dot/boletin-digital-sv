 const API_BASE_URL = "http://localhost:3000/api"; 

// Sesion y token
function getSession(){ return JSON.parse(localStorage.getItem("usuario") || "null"); }
function setSession(u){ localStorage.setItem("usuario", JSON.stringify(u)); }
function getToken(){ return localStorage.getItem("token"); }
function clearSession(){ 
    localStorage.removeItem("usuario"); 
    localStorage.removeItem("token"); 
} 

/*LOGIN (index.html)*/

const botonLogin = document.getElementById("login-btn");
if (botonLogin) {
  botonLogin.addEventListener("click", async () => { 
    const email = document.getElementById("email").value.trim();
    const clave = document.getElementById("password").value.trim(); 
    const elementoError = document.getElementById("login-error");
    const API_URL = `${API_BASE_URL}/login`; 
    
    try {
      const respuesta = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, clave: clave }) 
      });
      const datos = await respuesta.json();
      if (!respuesta.ok) {
        if (elementoError) { elementoError.textContent = datos.message || "Error al intentar loguearse."; }
        return;
      }
      
      localStorage.setItem("token", datos.token);
      setSession(datos.usuario); 
      
      // Redirigir según el rol
      if (datos.usuario.rol === "ADMIN") window.location.href = "panel-admin.html";
      else if (datos.usuario.rol === "PROFESOR") window.location.href = "panel-profesor.html";
      else window.location.href = "boletin.html";

    } catch (error) {
      console.error("Error de conexión:", error);
      if (elementoError) { elementoError.textContent = "No se pudo conectar al servidor."; }
    }
  });
}

/*BOTONES GLOBALES (Logout)*/
document.querySelectorAll(".logout-btn").forEach(b => {
  b.addEventListener("click", () => {
    clearSession();
    window.location.href = "index.html";
  });
});


/*PANEL PROFESOR*/
if (document.querySelector(".prof-main") && !document.querySelector(".admin-dashboard")) {

  // Verificación de Sesión
  const session = getSession();
  if (!session || session.rol !== "PROFESOR") {
    clearSession(); 
    window.location.href = "index.html";
  }

  // Rellenar UI (Navbar y "Mis Datos")
  if (session) {
      const userNameProfEl = document.getElementById("user-name-prof");
      if (userNameProfEl) userNameProfEl.textContent = session.nombre || "Profesor";
      const profNombreInput = document.getElementById("prof-nombre-usuario");
      const profCorreoInput = document.getElementById("prof-correo-usuario");
      if (profNombreInput) {
        profNombreInput.value = session.nombre || "";
        profCorreoInput.value = session.email || "";
      }
  }
  
  // Variables del Panel
  const menuButtons = Array.from(document.querySelectorAll(".prof-menu-btn"));
  const sections = Array.from(document.querySelectorAll(".prof-section"));
  const listaAlumnos = document.getElementById("lista-alumnos");
  const buscarInput = document.getElementById("buscar-alumno");
  const profAlumnoName = document.getElementById("prof-alumno-nombre");
  const profBoletinBody = document.getElementById("prof-boletin-body");
  let idAlumnoSeleccionado = null; 
  let listaAlumnosCache = []; 

  // Lógica de Pestañas (Sidebar)
  menuButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      menuButtons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const section = btn.getAttribute("data-section");
      sections.forEach(s => s.classList.remove("active"));
      const target = document.getElementById(section);
      if (target) target.classList.add("active");
    });
  });

  // Cargar Lista de Alumnos (Fetch)
  async function cargarListaAlumnos() {
      const token = getToken();
      try {
          const respuesta = await fetch(`${API_BASE_URL}/alumnos`, {
              headers: { "Authorization": `Bearer ${token}` }
          });
          if (!respuesta.ok) {
              const err = await respuesta.json();
              throw new Error(err.message);
          }
          const datos = await respuesta.json();
          listaAlumnosCache = datos.alumnos;
          renderAlumnoList(); 
      } catch (error) {
          console.error("Error al cargar alumnos:", error);
          listaAlumnos.innerHTML = "Error al cargar alumnos.";
          if (error.message.includes("expirado")) {
              clearSession(); window.location.href = "index.html";
          }
      }
  }

  // Renderizar Lista de Alumnos (con filtro de búsqueda)
  function renderAlumnoList(filtro = "") {
    listaAlumnos.innerHTML = "";
    const q = filtro.trim().toLowerCase();
    const alumnosFiltrados = listaAlumnosCache.filter(a => {
      const hay = `${a.nombre} ${a.email} ${a.curso || ""}`.toLowerCase();
      return hay.includes(q);
    });
    if (alumnosFiltrados.length === 0) {
        listaAlumnos.innerHTML = "No se encontraron alumnos.";
        return;
    }
    alumnosFiltrados.forEach(a => {
      const div = document.createElement("div");
      div.className = "lista-item";
      div.innerHTML = `<div>
          <div style="font-weight:700">${a.nombre}</div>
          <div class="muted" style="font-size:0.9rem">${a.email} — ${a.curso || "-"}</div>
        </div>
        <div><button class="save-btn small" data-id="${a.id}">Abrir</button></div>`;
      listaAlumnos.appendChild(div);
      div.querySelector("button").addEventListener("click", () => selectAlumno(a.id));
      div.addEventListener("dblclick", () => selectAlumno(a.id));
    });
  }
  buscarInput.addEventListener("input", (e) => renderAlumnoList(e.target.value));

  // Seleccionar Alumno y Cargar Boletín
  async function selectAlumno(id) {
    idAlumnoSeleccionado = id;
    const user = listaAlumnosCache.find(u => u.id === id);
    if (!user) return;
    profAlumnoName.textContent = user ? `${user.nombre} — ${user.curso || ""}`.trim() : "Alumno seleccionado";
    
    await renderProfBoletin(id); 
    
    menuButtons.forEach(b=>b.classList.remove("active"));
    document.querySelector(".prof-menu-btn[data-section=\"boletin\"]").classList.add("active");
    sections.forEach(s=>s.classList.remove("active"));
    document.getElementById("boletin").classList.add("active");
  }

  // Renderizar Boletín (Fetch)
  async function renderProfBoletin(alumnoId) {
    const token = getToken();
    profBoletinBody.innerHTML = `<tr><td colspan="10">Cargando boletín...</td></tr>`;
    try {
        const respuesta = await fetch(`${API_BASE_URL}/boletin/${alumnoId}`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (!respuesta.ok) throw new Error((await respuesta.json()).message);
        
        const datos = await respuesta.json();
        const boletin = datos.boletin;
        profBoletinBody.innerHTML = ""; 
        boletin.forEach(fila => {
            const tr = document.createElement("tr");
            tr.setAttribute("data-materia-id", fila.materiaId);
            tr.innerHTML = `
              <td class="mat">${fila.materiaNombre}</td>
              <td contenteditable="true">${fila.informe1 || ""}</td>
              <td contenteditable="true">${fila.informe2 || ""}</td>
              <td contenteditable="true">${fila.cuatri1 || ""}</td>
              <td contenteditable="true">${fila.informe1_c2 || ""}</td>
              <td contenteditable="true">${fila.informe2_c2 || ""}</td>
              <td contenteditable="true">${fila.cuatri2 || ""}</td>
              <td contenteditable="true">${fila.rec_dic || ""}</td>
              <td contenteditable="true">${fila.rec_feb || ""}</td>
              <td contenteditable="true">${fila.nota_final || ""}</td>
            `;
            profBoletinBody.appendChild(tr);
        });
    } catch (error) {
        console.error("Error al cargar boletín:", error);
        profBoletinBody.innerHTML = `<tr><td colspan="10">Error al cargar el boletín.</td></tr>`;
    }
  }

  // Guardar Boletín (Fetch)
  document.getElementById("guardar-boletin-prof").addEventListener("click", async () => {
    if (!idAlumnoSeleccionado) return alert("Seleccioná un alumno primero.");
    const token = getToken();
    const filas = Array.from(profBoletinBody.querySelectorAll("tr"));
    const notasParaEnviar = filas.map(tr => {
        const cells = tr.querySelectorAll("td");
        return {
          materiaId: tr.getAttribute("data-materia-id"),
          informe1: cells[1].textContent.trim(), informe2: cells[2].textContent.trim(), cuatri1: cells[3].textContent.trim(),
          informe1_c2: cells[4].textContent.trim(), informe2_c2: cells[5].textContent.trim(), cuatri2: cells[6].textContent.trim(),
          rec_dic: cells[7].textContent.trim(), rec_feb: cells[8].textContent.trim(), nota_final: cells[9].textContent.trim()
        };
    });
    try {
        const respuesta = await fetch(`${API_BASE_URL}/boletin`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify({ alumnoId: idAlumnoSeleccionado, notas: notasParaEnviar })
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.message);
        alert(datos.message); 
    } catch (error) {
        console.error("Error al guardar boletín:", error);
        alert("Error al guardar el boletín: " + error.message);
    }
  });

  // Guardar "Mis Datos" (Fetch)
  document.getElementById("prof-guardar-datos").addEventListener("click", async () => {
    const token = getToken();
    const nombre = document.getElementById("prof-nombre-usuario").value.trim();
    const email = document.getElementById("prof-correo-usuario").value.trim();
    const clave = document.getElementById("prof-clave-usuario").value.trim();
    if (!nombre || !email) { return alert("Nombre y Email son requeridos."); }
    
    const datosParaEnviar = { nombre, email };
    if (clave) { datosParaEnviar.clave = clave; }

    try {
        const respuesta = await fetch(`${API_BASE_URL}/usuarios/me`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify(datosParaEnviar)
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.message);
        
        alert(datos.message); 
        setSession(datos.usuario);
        document.getElementById("user-name-prof").textContent = datos.usuario.nombre; 
        document.getElementById("prof-clave-usuario").value = ""; 
    } catch (error) {
        console.error("Error al guardar 'Mis Datos':", error);
        alert("Error al guardar: " + error.message);
    }
  });

  // Carga Inicial del Panel
  cargarListaAlumnos();
}


/*PANEL ADMIN*/

if (document.querySelector(".admin-dashboard")) {

  // --- Verificación de Sesión ---
  const session = getSession();
  if (!session || session.rol !== "ADMIN") {
    clearSession();
    window.location.href = "index.html";
  }

  // Rellenar UI (Navbar y "Mis Datos")
  if(session) {
      const userNameAdminEl = document.getElementById("user-name-admin");
      if (userNameAdminEl) userNameAdminEl.textContent = session.nombre || "Administrador";
      const adminNombreInput = document.getElementById("admin-nombre-usuario");
      const adminCorreoInput = document.getElementById("admin-correo-usuario");
      if (adminNombreInput) {
        adminNombreInput.value = session.nombre || "";
        adminCorreoInput.value = session.email || "";
      }
  }
  
  // Lógica de Pestañas (Sidebar)
  const menuButtons = Array.from(document.querySelectorAll(".prof-menu-btn"));
  const sections = Array.from(document.querySelectorAll(".prof-section"));
  menuButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      menuButtons.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const section = btn.getAttribute("data-section");
      sections.forEach(s => s.classList.remove("active"));
      const target = document.getElementById(section);
      if (target) target.classList.add("active");
    });
  });
  
  // Variables del Panel
  const userListDiv = document.getElementById("admin-user-list");
  const form = {
    nombre: document.getElementById("admin-nombre"),
    email: document.getElementById("admin-email"),
    clave: document.getElementById("admin-password"), 
    rol: document.getElementById("admin-rol"),
    curso: null,
    buscarInput: document.getElementById("admin-buscar-usuario")
  };
  let idUsuarioEditando = null;
  let idAlumnoBoletin = null; 
  let listaDeUsuariosCache = []; 

  // Cargar y Mostrar Usuarios (Fetch)
  async function cargarListaUsuarios() {
    const token = getToken(); 
    if (!token) { return; }
    try {
        const respuesta = await fetch(`${API_BASE_URL}/usuarios`, {
            method: "GET",
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (!respuesta.ok) {
            const err = await respuesta.json();
            alert(`Error al cargar usuarios: ${err.message}`);
            if (respuesta.status === 401 || respuesta.status === 403) {
                clearSession(); window.location.href = "index.html";
            }
            return;
        }
        const datos = await respuesta.json();
        listaDeUsuariosCache = datos.usuarios; 
        
        renderUserList(); 
        
    } catch (error) {
        console.error("Error de red al cargar usuarios:", error);
        alert("Error de conexión al cargar usuarios.");
    }
  }
  
  // Renderizar Lista de Usuarios (con filtro de búsqueda)
  function renderUserList(filtro = "") {
    userListDiv.innerHTML = ""; 
    const q = filtro.trim().toLowerCase();

    const usuariosFiltrados = listaDeUsuariosCache.filter(u => {
        const hay = `${u.nombre} ${u.email} ${u.rol} ${u.curso || ""}`.toLowerCase();
        return hay.includes(q);
    });

    if (usuariosFiltrados.length === 0) {
        userListDiv.innerHTML = "No se encontraron usuarios.";
        return;
    }

    usuariosFiltrados.forEach(u => {
        const el = document.createElement("div");
        el.className = "lista-item";
        el.innerHTML = `<div><strong>${u.nombre}</strong><div class="muted">${u.email} — ${u.rol.toLowerCase()} — ${u.curso || ""}</div></div>
          <div style="display:flex;gap:8px;">
            <button class="save-btn small btn-edit" data-id="${u.id}">Editar</button>
            <button class="save-btn small btn-delete" data-id="${u.id}">Eliminar</button>
            ${u.rol === "ALUMNO" ? `<button class="save-btn small btn-boletin" data-id="${u.id}">Boletín</button>` : ""}
          </div>`;
        userListDiv.appendChild(el);
    });
    
    asignarEventosBotones(); 
  }
  
  // Evento para el nuevo input de búsqueda
  form.buscarInput.addEventListener("input", (e) => {
      renderUserList(e.target.value);
  });
  
  // Eventos botones de la lista
  function asignarEventosBotones() {

      // Botón Editar
      userListDiv.querySelectorAll(".btn-edit").forEach(b => {
        b.addEventListener("click", (e) => {
            const id = e.target.getAttribute("data-id");
            const u = listaDeUsuariosCache.find(user => user.id == id);
            if (u) {
              idUsuarioEditando = u.id; 
              form.nombre.value = u.nombre;
              form.email.value = u.email;
              form.rol.value = u.rol.toLowerCase();
              form.clave.value = ""; 
              form.clave.placeholder = "Dejar en blanco para no cambiar";
            }
        });
      });

      // Botón Eliminar
      userListDiv.querySelectorAll(".btn-delete").forEach(b => {
        b.addEventListener("click", (e) => {
            const id = e.target.getAttribute("data-id");
            if (confirm("¿Estás seguro de que quieres eliminar a este usuario? Esta acción es permanente.")) {
                eliminarUsuario(id);
            }
        });
      });

      // Botón Boletín
      userListDiv.querySelectorAll(".btn-boletin").forEach(b => {
        b.addEventListener("click", async (e) => {
          const id = e.target.getAttribute("data-id");
          const u = listaDeUsuariosCache.find(user => user.id == id);
          if (!u) return;
          
          await loadAdminBoletin(id, u.nombre);
          
          // Cambiar a la pestaña de boletines
          menuButtons.forEach(b => b.classList.remove("active"));
          document.querySelector(".prof-menu-btn[data-section=\"admin-boletines\"]").classList.add("active");
          sections.forEach(s => s.classList.remove("active"));
          document.getElementById("admin-boletines").classList.add("active");
        });
      });
  }

  // Botón 'Nuevo Usuario' (Limpiar formulario)
  document.getElementById("btn-nuevo-usuario").addEventListener("click", () => {
    idUsuarioEditando = null; 
    form.nombre.value = "";
    form.email.value = "";
    form.clave.value = "";
    form.rol.value="alumno";
    form.clave.placeholder = "";
  });

  // Guardar (Crear/Editar) (Fetch)
  document.getElementById("admin-guardar").addEventListener("click", async () => {
    const token = getToken();
    const datosUsuario = {
        nombre: form.nombre.value.trim(),
        email: form.email.value.trim(),
        clave: form.clave.value.trim(),
        rol: form.rol.value,
        curso: "" 
    };
    if (idUsuarioEditando && !datosUsuario.clave) {
        delete datosUsuario.clave;
    }
    
    let url = `${API_BASE_URL}/usuarios`;
    let method = "POST";
    
    if (idUsuarioEditando) {
        url = `${API_BASE_URL}/usuarios/${idUsuarioEditando}`;
        method = "PUT";
    }
    
    try {
        const respuesta = await fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify(datosUsuario)
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) return alert(`Error: ${datos.message}`);
        
        alert(datos.message); 
        cargarListaUsuarios(); 
        document.getElementById("btn-nuevo-usuario").click(); 
    } catch (error) {
        console.error("Error al guardar usuario:", error);
        alert("Error de conexión al guardar.");
    }
  });

  // Eliminar Usuario (Fetch)
  async function eliminarUsuario(id) {
    const token = getToken();
    try {
        const respuesta = await fetch(`${API_BASE_URL}/usuarios/${id}`, {
            method: "DELETE",
            headers: { "Authorization": `Bearer ${token}` },
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) return alert(`Error: ${datos.message}`);
        
        alert(datos.message); 
        cargarListaUsuarios(); 
    } catch (error) {
        console.error("Error al eliminar usuario:", error);
        alert("Error de conexión al eliminar.");
    }
  }
  
  // ========================================================
  // ===== INICIO: CORRECCIÓN loadAdminBoletin =====
  // ========================================================
  async function loadAdminBoletin(alumnoId, alumnoNombre) {
    const token = getToken();
    const tbody = document.getElementById("admin-boletin-body");
    tbody.innerHTML = `<tr><td colspan="10">Cargando boletín...</td></tr>`;
    try {
        const respuesta = await fetch(`${API_BASE_URL}/boletin/${alumnoId}`, {
            headers: { "Authorization": `Bearer ${token}` }
        });
        if (!respuesta.ok) throw new Error((await respuesta.json()).message);
        
        const datos = await respuesta.json();
        const boletin = datos.boletin;
        tbody.innerHTML = ""; 
        boletin.forEach(fila => {
            const tr = document.createElement("tr");
            tr.setAttribute("data-materia-id", fila.materiaId); 
            tr.innerHTML = `
              <td>${fila.materiaNombre}</td>
              <td contenteditable="true">${fila.informe1 || ""}</td>
              <td contenteditable="true">${fila.informe2 || ""}</td>
              <td contenteditable="true">${fila.cuatri1 || ""}</td>
              <td contenteditable="true">${fila.informe1_c2 || ""}</td>
              <td contenteditable="true">${fila.informe2_c2 || ""}</td>
              <td contenteditable="true">${fila.cuatri2 || ""}</td>
              <td contenteditable="true">${fila.rec_dic || ""}</td>
              <td contenteditable="true">${fila.rec_feb || ""}</td>
              <td contenteditable="true">${fila.nota_final || ""}</td>
            `;
            tbody.appendChild(tr);
        });
        
        idAlumnoBoletin = alumnoId; 
        document.getElementById("admin-guardar-boletin").setAttribute("data-alumno-id", alumnoId);
        // document.getElementById("exportar-pdf-admin").setAttribute("data-alumno-nombre", alumnoNombre); // Botón eliminado
    } catch (error) {
        console.error("Error al cargar boletín:", error);
        tbody.innerHTML = `<tr><td colspan="10">Error al cargar el boletín.</td></tr>`;
    }
  }
  // ======================================================
  // ===== FIN: CORRECCIÓN loadAdminBoletin =====
  // ======================================================

  // Guardar Boletín (Admin - Fetch)
  document.getElementById("admin-guardar-boletin").addEventListener("click", async () => {
    const token = getToken();
    const alumnoId = document.getElementById("admin-guardar-boletin").getAttribute("data-alumno-id");
    if (!alumnoId) return alert("Primero carga el boletín de un alumno.");

    const tbody = document.getElementById("admin-boletin-body");
    const filas = Array.from(tbody.querySelectorAll("tr"));
    
    const notasParaEnviar = filas.map(tr => {
        const cells = tr.querySelectorAll("td");
        return {
          materiaId: tr.getAttribute("data-materia-id"),
          informe1: cells[1].textContent.trim(), informe2: cells[2].textContent.trim(), cuatri1: cells[3].textContent.trim(),
          informe1_c2: cells[4].textContent.trim(), informe2_c2: cells[5].textContent.trim(), cuatri2: cells[6].textContent.trim(),
          rec_dic: cells[7].textContent.trim(), rec_feb: cells[8].textContent.trim(), nota_final: cells[9].textContent.trim()
        };
    });
    
    try {
        const respuesta = await fetch(`${API_BASE_URL}/boletin`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify({ alumnoId: alumnoId, notas: notasParaEnviar })
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.message);
        alert(datos.message); 
    } catch (error) {
        console.error("Error al guardar boletín:", error);
        alert("Error al guardar el boletín: " + error.message);
    }
  });
  
  // "Mis Datos" (Admin - Fetch)
  document.getElementById("admin-guardar-datos").addEventListener("click", async () => {
    const token = getToken();
    const nombre = document.getElementById("admin-nombre-usuario").value.trim();
    const email = document.getElementById("admin-correo-usuario").value.trim();
    const clave = document.getElementById("admin-clave-usuario").value.trim();
    if (!nombre || !email) {
      return alert("Nombre y Email son requeridos.");
    }
    const datosParaEnviar = { nombre, email };
    if (clave) { datosParaEnviar.clave = clave; }
    try {
        const respuesta = await fetch(`${API_BASE_URL}/usuarios/me`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify(datosParaEnviar)
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.message);
        
        alert(datos.message); 
        setSession(datos.usuario); 
        document.getElementById("user-name-admin").textContent = datos.usuario.nombre; 
        document.getElementById("admin-clave-usuario").value = ""; 
    } catch (error) {
        console.error("Error al guardar 'Mis Datos':", error);
        alert("Error al guardar: " + error.message);
    }
  });

  // Carga Inicial del Panel 
  cargarListaUsuarios(); 
}


/*PANEL ALUMNO*/

(async function renderAlumnoBoletinPage(){
  const tbody = document.getElementById("boletin-body");
  if (!tbody) return; // No estamos en la página del alumno
  
  // Verificación de Sesión

  const session = getSession();
  if (!session || session.rol !== "ALUMNO") { 
    clearSession(); 
    window.location.href = "index.html";
    return; 
  }

  // Rellenar UI (Navbar y "Mis Datos")

  const userNameEl = document.getElementById("user-name");
  if (userNameEl) userNameEl.textContent = session.nombre || "Alumno";
  const nombreInput = document.getElementById("nombre-usuario");
  const correoInput = document.getElementById("correo-usuario");
  if (nombreInput) {
    nombreInput.value = session.nombre || "";
    correoInput.value = session.email || "";
  }


  // Cargar Boletín (Fetch)

  const token = getToken();
  tbody.innerHTML = `<tr><td colspan="10">Cargando tu boletín...</td></tr>`;
  try {
      const respuesta = await fetch(`${API_BASE_URL}/boletin/me`, {
          headers: { "Authorization": `Bearer ${token}` }
      });
      if (!respuesta.ok) throw new Error((await respuesta.json()).message);
      
      const datos = await respuesta.json();
      const boletin = datos.boletin;

      tbody.innerHTML = "";
      boletin.forEach(fila => {
          const tr = document.createElement("tr");
          
          tr.innerHTML = `
            <td>${fila.materiaNombre}</td>
            <td>${fila.informe1 || ""}</td>
            <td>${fila.informe2 || ""}</td>
            <td>${fila.cuatri1 || ""}</td>
            <td>${fila.informe1_c2 || ""}</td>
            <td>${fila.informe2_c2 || ""}</td>
            <td>${fila.cuatri2 || ""}</td>
            <td>${fila.rec_dic || ""}</td>
            <td>${fila.rec_feb || ""}</td>
            <td>${fila.nota_final || ""}</td>
          `;
          tbody.appendChild(tr);
      });

  } catch (error) {
      console.error("Error al cargar tu boletín:", error);
      tbody.innerHTML = `<tr><td colspan="10">Error al cargar tu boletín.</td></tr>`;
  }
})();


// Guardar "Mis Datos" (Alumno - Fetch)

(function initGuardarDatosAlumno() {
  const btnGuardar = document.getElementById("guardar-datos");
  if (!btnGuardar) return; 

  btnGuardar.addEventListener("click", async () => {
    const token = getToken();
    const nombre = document.getElementById("nombre-usuario").value.trim();
    const email = document.getElementById("correo-usuario").value.trim();
    const clave = document.getElementById("clave-usuario").value.trim();
    if (!nombre || !email) {
      return alert("Nombre y Email son requeridos.");
    }
    const datosParaEnviar = { nombre, email };
    if (clave) { datosParaEnviar.clave = clave; }

    try {
        const respuesta = await fetch(`${API_BASE_URL}/usuarios/me`, {
            method: "PUT",
            headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
            body: JSON.stringify(datosParaEnviar)
        });
        const datos = await respuesta.json();
        if (!respuesta.ok) throw new Error(datos.message);

        alert(datos.message); 
        setSession(datos.usuario);
        document.getElementById("user-name").textContent = datos.usuario.nombre; 
        document.getElementById("clave-usuario").value = ""; 

    } catch (error) {
        console.error("Error al guardar 'Mis Datos':", error);
        alert("Error al guardar: " + error.message);
    }
  });
})();


// Pestañas (Alumno) 

(function initAlumnoTabs() {
    const navTabs = document.querySelectorAll(".nav-tab[data-tab]");
    const tabContents = document.querySelectorAll(".tab-content");
    if (!navTabs.length || !tabContents.length) return; 
    
    navTabs.forEach(tabButton => {
        tabButton.addEventListener("click", () => {
            const tabName = tabButton.getAttribute("data-tab");
            tabContents.forEach(content => { content.classList.remove("active"); });
            const targetContent = document.getElementById(tabName);
            if (targetContent) { targetContent.classList.add("active"); }
        });
    });
})();



/*(Exportar PDF)*/


// Exportar PDF (Alumno)

(function initExportPdfAlumno() {
  const btnExport = document.getElementById("exportar-pdf-alumno");
  if (!btnExport) return; 
  
  btnExport.addEventListener("click", async () => {
    const session = getSession();
    if (!session) return;
    const table = document.getElementById("boletin-excel");
    if (!table) return alert("No se encontró la tabla del boletín.");
    const alumnoNombre = session.nombre || "Alumno";
    await exportTableToPDF(table, alumnoNombre);
  });
})();


// Cargar Imagen para PDF

function loadImage(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = (e) => reject(new Error(`Error al cargar la imagen: ${url}`));
        
        if (url === "recursos/logo.png") {
            img.src = "recusros/logo.png";
        } else {
            img.src = url;
        }
    });
}



// Exportar PDF (con Logo)

async function exportTableToPDF(tableElement, alumnoNombre) {
  if (!tableElement) return alert("No hay tabla para exportar.");
  if (typeof html2canvas === "undefined" || typeof jspdf === "undefined") {
    alert("Error: Las librerías PDF no están cargadas. Revisa los <script> en el HTML.");
    return;
  }

  try {

    // 1. Cargar el logo
    
    const logoImg = await loadImage("recusros/logo.png");

    // 2. Renderizar la tabla

    const canvas = await html2canvas(tableElement, { scale: 2 });
    const tableImgData = canvas.toDataURL("image/png");
    
    // 3. Crear PDF

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation:"landscape", unit:"mm", format:"a4" });
    const pageW = pdf.internal.pageSize.getWidth();
    const margin = 10;
    const contentW = pageW - (margin * 2);

    // 4. Añadir Logo

    const logoW = 20; 
    const logoH = (logoImg.height / logoImg.width) * logoW; 
    pdf.addImage(logoImg, "PNG", margin, margin, logoW, logoH);

    // 5. Añadir Títulos

    const fecha = new Date().toLocaleDateString();
    pdf.setFontSize(14);
    pdf.text("Boletín Académico", margin + logoW + 5, margin + (logoH / 2) - 3); 
    pdf.setFontSize(10);
    pdf.text(`Alumno: ${alumnoNombre || "-"}    Fecha: ${fecha}`, margin + logoW + 5, margin + (logoH / 2) + 3);
    
    // 6. Añadir Tabla

    const tableY = margin + logoH + 10; 
    const tableImgH = (canvas.height / canvas.width) * contentW;
    
    pdf.addImage(tableImgData, "PNG", margin, tableY, contentW, tableImgH);
    
    const name = `boletin_${(alumnoNombre||"alumno").replace(/\s+/g,"_")}.pdf`;
    pdf.save(name);

  } catch (e) {
    console.error(e);
    alert("Error al exportar PDF: " + (e.message || e));
  }
}