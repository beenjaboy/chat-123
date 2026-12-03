import React, { useState, useEffect, useRef } from 'react';
import { Send, MessageSquare, User, Shield, Wrench, Briefcase, ArrowLeft } from 'lucide-react';
import { chatService } from '../services/chatService';
import '../styles/Chat.css';



const Chat = ({ modoFlotante = false }) => {
  const usuarioStorage = JSON.parse(localStorage.getItem('usuario'));
  const [usuarioValido, setUsuarioValido] = useState(usuarioStorage);
  const [vistaMobileChat, setVistaMobileChat] = useState(false);

  const [contactos, setContactos] = useState([]);
  const [contactoActivo, setContactoActivo] = useState(null);
  const [mensajes, setMensajes] = useState([]);
  const [nuevoMensaje, setNuevoMensaje] = useState('');
  const [errorBackend, setErrorBackend] = useState('');
  const finChatRef = useRef(null);

  
  useEffect(() => {
    const inicializarChat = async () => {
      try {
       
        const todosLosUsuarios = await chatService.obtenerContactos({ id: -1 });
        
        if (!Array.isArray(todosLosUsuarios) || todosLosUsuarios.length === 0) {
          setErrorBackend("No hay usuarios cargados en la base de datos.");
          return;
        }

        
        let yo = todosLosUsuarios.find(u => u.id === usuarioStorage?.id);

        
        if (!yo) {
          yo = todosLosUsuarios.find(u => u.rol === usuarioStorage?.rol) || todosLosUsuarios.at(0);
          setUsuarioValido(yo);
        }

       
        
        const otrosUsuarios = todosLosUsuarios.filter(u => u.id !== yo.id);
        const filtrados = yo.rol === 'Cliente'
          ? otrosUsuarios.filter(c => 
              c.rol === 'Administrador' || 
              c.rol === 'Supervisor' || 
              c.rol === 'Operario'
            )
          : otrosUsuarios;


        setContactos(filtrados);
        if (filtrados.length > 0 && !contactoActivo) {
          setContactoActivo(filtrados.at(0));
        }
      } catch (err) {
        setErrorBackend("Error al conectar con el servidor de usuarios.");
      }
    };

    inicializarChat();
  }, []);

  useEffect(() => {
    if (!usuarioValido?.id || !contactoActivo?.id) return;

    let activo = true;
    let intervalo = null;

    const cargarHistorial = async () => {
      try {
        const data = await chatService.obtenerConversacion(usuarioValido.id, contactoActivo.id);
        if (!activo) return;

        setErrorBackend('');
        const charlaExacta = data.filter((m) => {
          const remId = m.remitente?.id ?? m.remitenteId;
          const destId = m.destinatario?.id ?? m.destinatarioId;
          return (
            (remId === usuarioValido.id && destId === contactoActivo.id) ||
            (remId === contactoActivo.id && destId === usuarioValido.id)
          );
        });
        setMensajes(charlaExacta);
      } catch (err) {
        if (!activo) return;
        const msgError = err.response?.data?.message || err.response?.data || "No se pudo cargar la conversación.";
        setErrorBackend(typeof msgError === 'string' ? msgError : "Error 400 al consultar el chat.");
        
        if (intervalo) clearInterval(intervalo);
      }
    };

    cargarHistorial();
    intervalo = setInterval(cargarHistorial, 3000);

    return () => {
      activo = false;
      if (intervalo) clearInterval(intervalo);
    };
  }, [usuarioValido?.id, contactoActivo?.id]);

  useEffect(() => {
    finChatRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensajes]);

  const manejarEnvio = async (e) => {
    e.preventDefault();
    if (!nuevoMensaje.trim() || !contactoActivo?.id || !usuarioValido?.id) return;

    const textoAEnviar = nuevoMensaje.trim();
    setNuevoMensaje('');

    const mensajeTemporal = {
      id: Date.now(),
      remitente: { id: usuarioValido.id, nombre: usuarioValido.nombre },
      destinatario: { id: contactoActivo.id },
      mensaje: textoAEnviar,
      fecha: new Date().toISOString()
    };

    setMensajes((prev) => [...prev, mensajeTemporal]);

    try {
      const guardadoEnBD = await chatService.enviarMensaje(
        usuarioValido.id,
        contactoActivo.id,
        textoAEnviar
      );
      setMensajes((prev) =>
        prev.map((m) => (m.id === mensajeTemporal.id ? guardadoEnBD : m))
      );
    } catch (error) {
      const msgError = error.response?.data?.message || "No se pudo enviar el mensaje.";
      setErrorBackend(msgError);
    }
  };

  const formatearHora = (fechaRaw) => {
    if (!fechaRaw) return '';
    const fecha = new Date(fechaRaw);
    if (isNaN(fecha.getTime())) return '';
    return fecha.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const obtenerIconoRol = (rol) => {
    switch ((rol || '').toLowerCase()) {
      case 'administrador': return <Shield size={14} />;
      case 'supervisor': return <Briefcase size={14} />;
      case 'operario': return <Wrench size={14} />;
      default: return <User size={14} />;
    }
  };

      return (
    <div 
      className={`af-chat-wrapper ${modoFlotante ? 'flotante' : 'pantalla-completa'} ${vistaMobileChat ? 'chat-abierto-mobile' : ''}`}
      style={
        modoFlotante 
          ? { width: '650px', maxWidth: '92vw', height: '480px', textAlign: 'left' } 
          : { 
              width: '100%', 
              minWidth: 'calc(100vw - 150px)', 
              maxWidth: '100%', 
              height: 'calc(100vh - 60px)', 
              margin: 0, 
              textAlign: 'left' 
            }
      }
    >


      <aside className="af-chat-sidebar">
        <div className="af-chat-sidebar-header">
          <div>
            <h3>Mensajería AgroFlow</h3>
            <span className="af-chat-mi-rol">
              {usuarioValido?.nombre} ({usuarioValido?.rol})
            </span>
          </div>
        </div>

        <div className="af-chat-contactos">
          {contactos.map((c) => (
            <div
              key={c.id}
              className={`af-contacto-card ${contactoActivo?.id === c.id ? 'activo' : ''}`}
              onClick={() => {
                  setContactoActivo(c);
                  setVistaMobileChat(true);
                }}

            >
              <div className="af-contacto-avatar">
                {c.nombre?.charAt(0).toUpperCase()}
              </div>
                            <div className="af-contacto-datos">
                <strong>{c.nombre} {c.apellido || ''}</strong>
                {usuarioValido?.rol !== 'Cliente' && (
                  <span className={`af-rol-pill ${(c.rol || '').toLowerCase()}`}>
                    {obtenerIconoRol(c.rol)} {c.rol}
                  </span>
                )}
              </div>

            </div>
          ))}
        </div>
      </aside>

      <section className="af-chat-main">
        {contactoActivo ? (
          <>
            <header className="af-chat-header">
            <button 
                type="button"
                className="af-btn-volver-mobile" 
                onClick={() => setVistaMobileChat(false)}
              >
                <ArrowLeft size={20} />
              </button>
              

                            <div>
                <h4>{contactoActivo.nombre} {contactoActivo.apellido || ''}</h4>
                {usuarioValido?.rol !== 'Cliente' && (
                  <span className={`af-rol-pill ${(contactoActivo.rol || '').toLowerCase()}`}>
                    {contactoActivo.rol}
                  </span>
                )}
              </div>

            </header>

            {errorBackend && (
              <div style={{ background: '#fee2e2', color: '#b91c1c', padding: '8px 16px', fontSize: '12px', fontWeight: 'bold' }}>
                ⚠️ {errorBackend}
              </div>
            )}

            <div className="af-chat-mensajes">
              {mensajes.length === 0 ? (
                <div className="af-chat-empty">
                  <MessageSquare size={32} opacity={0.3} />
                  <p>Iniciá una conversación con {contactoActivo.nombre}</p>
                </div>
              ) : (
                mensajes.map((msg) => {
                  const idRemitente = msg.remitente?.id ?? msg.remitenteId;
                  const esMio = idRemitente === usuarioValido?.id;
                  const textoMostrar = String(
                    msg.mensaje ?? msg.textoMensaje ?? msg.contenido ?? msg.texto ?? ''
                  ).replace(/^"|"$/g, '');
                  const fechaMostrar = msg.fecha ?? msg.fechaEnvio ?? msg.hora;

                  return (
                    <div key={msg.id} className={`af-msg-row ${esMio ? 'mio' : 'otro'}`}>
                      <div className="af-msg-bubble">
                        {!esMio && (
                          <span className="af-msg-sender">
                            {msg.remitente?.nombre || contactoActivo.nombre}
                          </span>
                        )}
                        <p>{textoMostrar}</p>
                        <span className="af-msg-time">{formatearHora(fechaMostrar)}</span>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={finChatRef} />
            </div>

                        <form 
              className="af-chat-form" 
              onSubmit={manejarEnvio}
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                gap: '12px', 
                padding: '16px 24px', 
                width: '100%', 
                boxSizing: 'border-box' 
              }}
            >
              <input
                type="text"
                placeholder={`Escribir mensaje a ${contactoActivo.nombre}...`}
                value={nuevoMensaje}
                onChange={(e) => setNuevoMensaje(e.target.value)}
                style={{ 
                  flex: 1, 
                  width: '100%', 
                  maxWidth: 'none', 
                  padding: '14px 18px', 
                  fontSize: '15px',
                  borderRadius: '10px',
                  border: '1.5px solid #cbd5e1',
                  margin: 0
                }}
              />
              <button 
                type="submit"
                style={{ 
                  width: 'auto', 
                  flexShrink: 0, 
                  padding: '14px 24px', 
                  fontSize: '15px' 
                }}
              >
                <Send size={18} />
                <span>Enviar</span>
              </button>
            </form>
          </>
        ) : (
          <div className="af-chat-empty">Seleccioná un contacto para chatear</div>
        )}
      </section>
    </div>
  );
};

export default Chat;
