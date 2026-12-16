
/* VAL_VIAS · marcas en vivo (Firebase marcas_vias) · ValidaCatastral ©diegocampos
   Sin sesión anónima. Usa la sesión de Firebase ya abierta en validacatastral.github.io
   (admin o equipo); si no hay o es anónima, pide la clave del equipo. La clave no se guarda:
   solo queda la sesión de Firebase. Sin sesión, el mapa y la tabla se ven, pero las marcas no. */
if(window.VISOR_SNAP){
  const est = t => { try{ window.MK_ESTADO && window.MK_ESTADO(t); }catch(e){} };
  if(location.protocol === "file:"){ est("off"); }
  else{
    const CUENTA = "equipo.validacatastral@gmail.com";
    const $i = id => document.getElementById(id);
    let accion = null;
    const ui = (t, txt, btn, fn) => {
      est(t); const e = $i("mkSt"); if(e){ e.textContent = txt; e.className = t; }
      const d = $i("olDot"); if(d) d.className = t;
      let b = $i("mkKey");
      if(!b && e){ b = document.createElement("button"); b.id = "mkKey"; b.type = "button";
        b.style.cssText = "display:block;font:inherit;font-size:11px;background:none;border:0;color:var(--hi);text-decoration:underline;cursor:pointer;padding:0;margin-top:2px";
        b.onclick = () => accion && accion(); e.insertAdjacentElement("afterend", b); }
      accion = fn || null; if(b){ b.textContent = btn || ""; b.style.display = btn ? "block" : "none"; }
    };
    const msgAuth = e => { const c = (e && e.code) || "";
      if(/invalid-credential|wrong-password|invalid-login-credentials|user-not-found|invalid-email|missing-password/.test(c)) return "Clave incorrecta.";
      if(/too-many-requests/.test(c)) return "Demasiados intentos. Espera unos minutos y vuelve a intentar.";
      if(/network-request-failed|unavailable|timeout/.test(c)) return "Sin conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";
      if(/user-disabled/.test(c)) return "La cuenta del equipo está deshabilitada. Avisa al administrador.";
      return "No se pudo conectar (" + (c || (e && e.message) || "error") + ").";
    };
    ui("off", "Marcas: conectando…");
    try{
      const B = "https://www.gstatic.com/firebasejs/10.12.0/";
      const { initializeApp } = await import(B+"firebase-app.js");
      const { getFirestore, collection, onSnapshot, query, where, doc, setDoc } = await import(B+"firebase-firestore.js");
      const { getAuth, onAuthStateChanged, signInWithEmailAndPassword } = await import(B+"firebase-auth.js");
      const { initializeAppCheck, ReCaptchaV3Provider } = await import(B+"firebase-app-check.js");
      /* App por defecto: comparte la sesión con el admin y la vista de revisores del mismo dominio */
      const app = initializeApp({apiKey:"AIzaSyBrTT-bK_UTZLSg6BVMiVviIQmAYFbGo9Q",authDomain:"dataforge-mio.firebaseapp.com",projectId:"dataforge-mio",storageBucket:"dataforge-mio.firebasestorage.app",messagingSenderId:"687282166437",appId:"1:687282166437:web:83772a6d56c52185784b4c"});
      try{ initializeAppCheck(app, {provider:new ReCaptchaV3Provider("6LfXWiotAAAAAJkUjVREaZ0OGJ007YSqm3R74ImI"), isTokenAutoRefreshEnabled:true}); }catch(e){ console.warn("appcheck", e); }
      const db = getFirestore(app), auth = getAuth(app);
      const valida = () => { const u = auth.currentUser; return u && !u.isAnonymous ? u : null; };
      const srv = {};            // última versión confirmada por el servidor de cada marca
      let quitar = null, sinPermiso = false;

      /* Ventana para la clave del equipo (input de contraseña; nada se guarda fuera de la sesión de Firebase) */
      const pedirClave = motivo => new Promise(fin => {
        const u = valida(), cambia = u && u.email !== CUENTA;
        const ov = document.createElement("div");
        ov.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font:13px/1.45 system-ui,sans-serif";
        ov.innerHTML = '<form style="background:var(--bg,#14181f);color:var(--tx,#e8e8e8);border:1px solid var(--line,#444);padding:18px 20px;width:min(380px,92vw);box-shadow:0 10px 40px rgba(0,0,0,.5)">' +
          '<b style="display:block;font-size:14px;margin-bottom:6px">Clave del equipo</b>' +
          '<div data-motivo style="margin-bottom:10px;opacity:.85"></div>' +
          (cambia ? '<div style="margin-bottom:10px;padding:6px 8px;border:1px solid #d9a400;color:#d9a400">Ojo: entrar con la clave del equipo cierra la sesión de <b data-u></b> y cambia la sesión de las otras páginas de validacatastral.github.io abiertas en este navegador (admin y vista de revisores).</div>' : '') +
          '<div style="margin-bottom:10px;font-size:11px;opacity:.7">La sesión del equipo queda abierta en este navegador y la usan también las otras páginas de validacatastral.github.io.</div>' +
          '<input type="password" autocomplete="off" required style="width:100%;box-sizing:border-box;padding:7px;font:inherit;background:transparent;color:inherit;border:1px solid var(--line,#666)">' +
          '<div data-m style="min-height:18px;margin-top:6px;color:#ff6b6b"></div>' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px"><button type="button" data-c style="font:inherit;padding:5px 12px;cursor:pointer">Cancelar</button><button type="submit" style="font:inherit;padding:5px 12px;cursor:pointer">Entrar</button></div></form>';
        const f = ov.querySelector("form"), inp = ov.querySelector("input"), m = ov.querySelector("[data-m]"), bt = ov.querySelector('[type="submit"]');
        f.querySelector("[data-motivo]").textContent = motivo || "Ingresa la clave del equipo para ver y guardar las marcas.";
        if(cambia) f.querySelector("[data-u]").textContent = u.email || "otra cuenta";
        const cerrar = ok => { ov.remove(); fin(ok); };
        ov.querySelector("[data-c]").onclick = () => cerrar(false);
        ov.addEventListener("keydown", e => { if(e.key === "Escape") cerrar(false); });
        f.onsubmit = async e => {
          e.preventDefault(); if(!inp.value) return;
          bt.disabled = true; m.style.color = "inherit"; m.textContent = "Verificando…";
          try{ await signInWithEmailAndPassword(auth, CUENTA, inp.value); inp.value = ""; cerrar(true); }
          catch(err){ console.warn("clave", err); m.style.color = "#ff6b6b"; m.textContent = msgAuth(err); bt.disabled = false; inp.select(); }
        };
        document.body.appendChild(ov); inp.focus();
      });
      const ingresar = motivo => pedirClave(motivo);

      const limpiar = () => { const ch = {}; Object.keys(srv).forEach(k => { ch[k] = null; delete srv[k]; });
        if(Object.keys(ch).length) try{ window.MK_RECIBIR && window.MK_RECIBIR(ch); }catch(e){} };
      const pedirSesion = () => { limpiar(); ui("off", "Marcas: ingresa la clave del equipo", "Ingresar clave", () => ingresar()); };
      const avisoPermiso = u => { sinPermiso = true;
        ui("err", "Marcas: la sesión abierta (" + ((u && u.email) || "otra cuenta") + ") no tiene permiso", "Entrar con la clave del equipo",
          () => ingresar("La sesión abierta no tiene permiso para las marcas.")); };

      const conectar = u => {
        if(quitar){ quitar(); quitar = null; }
        sinPermiso = false;
        if(!u || u.isAnonymous){ pedirSesion(); return; }
        ui("off", "Marcas: conectando…");
        const pol = window.MK_POL || "";
        const q = pol ? query(collection(db,"marcas_vias"), where("pol","==",pol)) : collection(db,"marcas_vias");
        quitar = onSnapshot(q, sn => {
          const ch = {};
          sn.docChanges().forEach(c => { const id = c.doc.id;
            ch[id] = c.type === "removed" ? null : c.doc.data();
            if(!c.doc.metadata.hasPendingWrites){ if(c.type === "removed") delete srv[id]; else srv[id] = c.doc.data(); } });
          try{ window.MK_RECIBIR && window.MK_RECIBIR(ch); }catch(e){ console.warn(e); }
          if(!sinPermiso) ui("on", "● Marcas en vivo");
        }, e => {
          console.warn("marcas", e); quitar = null; limpiar();
          if(e.code === "permission-denied") avisoPermiso(u);
          else ui("err", "Marcas: sin conexión. " + msgAuth(e), "Reintentar", () => conectar(valida()));
        });
      };

      /* Guardado: solo se da por guardada cuando el servidor lo confirma; si falla, se vuelve a lo confirmado */
      window.MK_FB = { guardar: async (k, o) => {
        try{
          if(!valida() && !(await ingresar("Para guardar marcas, ingresa la clave del equipo."))){
            const e = new Error("Ingresa la clave del equipo para guardar marcas."); e.code = "vv/sin-clave"; throw e; }
          if(navigator.onLine === false){ const e = new Error("Sin conexión a internet."); e.code = "unavailable"; throw e; }
          let t; const plazo = new Promise((_, no) => { t = setTimeout(() => { const e = new Error("timeout"); e.code = "timeout"; no(e); }, 15000); });
          try{ await Promise.race([setDoc(doc(db,"marcas_vias",k), o, {merge:true}), plazo]); } finally{ clearTimeout(t); }
        }catch(e){
          console.warn("guardar marca", e);
          try{ window.MK_RECIBIR && window.MK_RECIBIR({[k]: srv[k] || null}); }catch(e2){}
          if(e.code === "vv/sin-clave") throw e;
          if(e.code === "permission-denied"){ avisoPermiso(auth.currentUser);
            throw new Error("la sesión abierta no tiene permiso para guardar marcas. Usa «Entrar con la clave del equipo» en el panel del revisor."); }
          if(e.code === "timeout") throw new Error("el servidor no confirmó el guardado (conexión lenta o sin internet). La marca no se da por guardada; si se completa al reconectar, aparecerá sola.");
          throw new Error(msgAuth(e));
        }
      }};

      /* Esperar a que Firebase diga si hay sesión antes de decidir */
      onAuthStateChanged(auth, u => conectar(u));
    }catch(e){ console.warn("marcas", e); est("err"); const s = $i("mkSt"); if(s) s.textContent = "Marcas: sin conexión (no se pudo cargar Firebase)"; }
  }
}
