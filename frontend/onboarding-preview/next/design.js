(() => {
  const root = document.getElementById("gm-proto");
  const get = (selector) => root.querySelector(selector);
  const all = (selector) => Array.from(root.querySelectorAll(selector));
  const steps = ["company", "brand", "products", "marketing", "channels", "media", "review"];
  const entryPoints = ["start", "assistant"];
  const field = (name) => get(`[data-field="${name}"]`);
  const value = (name) => field(name).value.trim();
  const fileNames = (name) => Array.from(get(`[data-file="${name}"]`).files, file => file.name).join(", ");
  const summary = (section, values) => {
    get(`[data-summary="${section}"]`).textContent = values.filter(Boolean).join("\n") || translated("No details added");
  };
  const withLabel = (label, value) => value ? `${label} · ${value}` : "";
  const spanish = {
  "Development preview. Registration and payment are simulated. Use sample information.": "Vista previa de desarrollo. El registro y el pago son simulados. Usa datos de ejemplo.",
  "Open an older preview draft": "Abrir un borrador de la vista previa anterior",
  "Saving catalog on this browser…": "Guardando el catálogo en este navegador…",
  "Catalog and drafts saved on this browser.": "El catálogo y los borradores se guardaron en este navegador.",
  "Catalog storage is unavailable. Keep this tab open to preserve your work.": "El almacenamiento del catálogo no está disponible. Mantén esta pestaña abierta para conservar tu trabajo.",
  "Catalog changed in another tab. Changes here were not saved.": "El catálogo se modificó en otra pestaña. Los cambios de esta pestaña no se guardaron.",
  "Change type": "Cambiar tipo",
  "Undo": "Deshacer",
  "{name} removed.": "Se quitó {name}.",
  "Import CSV": "Importar CSV",
  "Import offerings": "Importar productos y servicios",
  "Use a CSV with type, name, and description columns. Enter Product or Service for each type.": "Usa un CSV con las columnas type, name y description. Escribe Product o Service en la columna type.",
  "Choose a CSV file": "Elige un archivo CSV",
  "CSV contents": "Contenido del CSV",
  "Preview import": "Previsualizar importación",
  "Close import": "Cerrar importación",
  "CSV preview": "Vista previa del CSV",
  "Use the headers type, name, and description and include at least one offering.": "Usa los encabezados type, name y description e incluye al menos un producto o servicio.",
  "Check the quotation marks in the CSV.": "Revisa las comillas en el CSV.",
  "Could not read this CSV file.": "No se pudo leer este archivo CSV.",
  "Row {row}": "Fila {row}",
  "Expected three columns.": "Se esperaban tres columnas.",
  "Choose a type that matches what your business offers.": "Elige un tipo que corresponda a lo que ofrece tu empresa.",
  "Name and description are required.": "El nombre y la descripción son obligatorios.",
  "Fix the flagged rows before importing.": "Corrige las filas señaladas antes de importar.",
  "{count} rows ready to import.": "{count} filas listas para importar.",
  "{count} offerings imported.": "Se importaron {count} productos o servicios.",
  "Preview attachments": "Ver archivos adjuntos",
  "Photo: {name}": "Foto: {name}",
  "Could not clear the saved catalog. Try again.": "No se pudo borrar el catálogo guardado. Inténtalo de nuevo.",
  "Add the products and services your business offers.": "Agrega los productos y servicios que ofrece tu empresa.",
  "Your offerings": "Tus productos y servicios",
  "Offering type": "Tipo de producto o servicio",
  "Product": "Producto",
  "Service": "Servicio",
  "Add product": "Agregar producto",
  "Add service": "Agregar servicio",
  "Edit product": "Editar producto",
  "Edit service": "Editar servicio",
  "Save product": "Guardar producto",
  "Save service": "Guardar servicio",
  "Product name": "Nombre del producto",
  "Service name": "Nombre del servicio",
  "e.g. Canvas tote": "p. ej., bolsa de lona",
  "Select what your business offers to get started.": "Para empezar, selecciona qué ofrece tu empresa.",
  "Offerings outside this selection are saved and will reappear if you switch back.": "Los productos o servicios fuera de esta selección se conservarán y volverán a aparecer si cambias la selección.",
  "Add offering": "Agregar producto o servicio",
  "Edit offering": "Editar producto o servicio",
  "Save offering": "Guardar producto o servicio",
  "Description": "Descripción",
  "Photos": "Fotos",
  "Videos": "Videos",
  "Recommended": "Recomendado",
  "Attached media": "Archivos adjuntos",
  "Search offerings": "Buscar productos y servicios",
  "No offerings added yet.": "Aún no has agregado productos ni servicios.",
  "1 offering": "1 producto o servicio",
  "{count} offerings": "{count} productos y servicios",
  "No matching offerings.": "No hay productos o servicios que coincidan.",
  "{count} photos": "{count} fotos",
  "{count} videos": "{count} videos",
  "1 photo": "1 foto",
  "1 video": "1 video",
  "Edit {name}": "Editar {name}",
  "Remove": "Quitar",
  "Remove {name}": "Quitar {name}",
  "Choose photo or video files that match the field.": "Elige archivos de foto o video que correspondan al campo.",
  "Enter a name.": "Ingresa un nombre.",
  "Enter a description.": "Ingresa una descripción.",
  "Required": "Obligatorio",
  "Discard draft": "Descartar borrador",
  "Resume edit": "Reanudar edición",
  "Resume edit {name}": "Reanudar edición de {name}",
  "Unfinished edits are kept. Select the offering’s type and choose Resume edit.": "Los cambios pendientes se conservan. Selecciona el tipo de producto o servicio y elige Reanudar edición.",
  "Continue to Marketing": "Continuar a Marketing",
  "Continue with draft": "Continuar con el borrador",
  "Return to Review with draft": "Volver a Revisión con el borrador",
  "You can return to this draft from Products & Services. Save it when it’s ready to include it in Review.": "Puedes volver a este borrador desde Productos y servicios. Guárdalo cuando esté listo para incluirlo en la revisión.",
  "There’s an unfinished offering draft. Select Improve to return to it.": "Hay un producto o servicio en borrador. Selecciona Mejorar para volver a editarlo.",
  "Brand kit": "Kit de marca",
  "Brand recommendations": "Recomendaciones de marca",
  "Connected accounts": "Cuentas conectadas",
  "Previous": "Anterior",
  "Next": "Siguiente",
  "Add a logo": "Agrega un logotipo",
  "Replace logo": "Reemplaza el logotipo",
  "Remove logo": "Quitar logotipo",
  "Add a website": "Agrega un sitio web",
  "Add social profiles": "Agrega perfiles sociales",
  "Show editable recommendations": "Ver recomendaciones editables",
  "Core palette": "Paleta principal",
  "Edit colors": "Editar colores",
  "Edit fonts": "Editar fuentes",
  "Body": "Cuerpo",
  "Caption": "Pie",
  "Metric": "Métrica",
  "Canvas": "Fondo",
  "Surface": "Superficie",
  "Primary brand color": "Color principal de marca",
  "Secondary / accent": "Color secundario o de acento",
  "Primary text": "Texto principal",
  "Muted text": "Texto atenuado",
  "Canvas hex code": "Código hexadecimal del fondo",
  "Surface hex code": "Código hexadecimal de la superficie",
  "Primary brand color hex code": "Código hexadecimal del color principal de marca",
  "Secondary / accent hex code": "Código hexadecimal del color secundario o de acento",
  "Primary text hex code": "Código hexadecimal del texto principal",
  "Muted text hex code": "Código hexadecimal del texto atenuado",
  "Core brand and UI font": "Fuente principal de marca e interfaz",
  "Use core font": "Usar la fuente principal",
  "Monospace font": "Fuente monoespaciada",
  "Technical screens only": "Solo para pantallas técnicas",
  "None": "Ninguna",
  "The core font covers headings and everyday text. Add a display font for marketing headlines or a monospace font for aligned technical text.": "Usa la fuente principal en títulos y textos habituales. Agrega una fuente para titulares de marketing o una fuente monoespaciada para alinear texto técnico.",
  "Building an app or dashboard": "Estoy creando una aplicación o un panel",
  "App and dashboard color roles": "Colores para aplicaciones y paneles",
  "One border and divider color for dense interfaces.": "Un color para bordes y separadores en interfaces densas.",
  "Four status colors for in-app feedback: green for success, yellow for warning, red for error, and blue for info.": "Cuatro colores de estado en la aplicación: verde para éxito, amarillo para advertencia, rojo para error y azul para información.",
  "Four to six chart colors for multi-metric comparisons.": "De cuatro a seis colores para comparar varias métricas en gráficos.",
  "Color usage guidelines": "Guía de uso del color",
  "Test contrast in each supported theme and on photos. Use a single black or white version when print requires one color. Use official third-party colors only on the relevant partner controls.": "Comprueba el contraste en cada tema y sobre fotos. Usa una versión en negro o blanco cuando la impresión requiera un solo color. Usa los colores oficiales de terceros solo en sus controles correspondientes.",
  "Missing sources: {sources}.": "Fuentes que faltan: {sources}.",
  "logo": "logotipo",
  "website": "sitio web",
  "social profiles": "perfiles sociales",
  "This preview records website and social details without analyzing their content.": "Esta vista previa registra los datos del sitio web y las redes sociales sin analizar su contenido.",
  "This logo could not be analyzed. Try another image.": "No se pudo analizar el logotipo. Prueba con otra imagen.",
  "Recommendations use the evidence available.": "Las recomendaciones usan la información disponible.",
  "The primary color is sampled from your logo. The other colors are recommendations.": "El color principal se toma de tu logotipo. Los demás colores son recomendaciones.",
  "Logo-based recommendations are used for unedited colors.": "Los colores sin editar usan las recomendaciones basadas en el logotipo.",
  "Starter colors follow the webpage appearance. Add a readable logo to sample a brand color.": "Los colores iniciales siguen la apariencia de la página. Agrega un logotipo legible para obtener un color de marca.",
  "Font choices are Google Fonts recommendations. Font identity has not been verified.": "Las fuentes de Google Fonts son recomendaciones. La identidad tipográfica aún no se ha verificado.",
  "Uploaded logo": "Logotipo cargado",
  "Brand palette": "Paleta de marca",
  "Primary color": "Color principal",
  "Light neutral": "Neutro claro",
  "Dark neutral": "Neutro oscuro",
  "Action accent": "Acento de acción",
  "Primary color hex code": "Código hexadecimal del color principal",
  "Light neutral hex code": "Código hexadecimal del neutro claro",
  "Dark neutral hex code": "Código hexadecimal del neutro oscuro",
  "Action accent hex code": "Código hexadecimal del acento de acción",
  "Suggested Google Fonts": "Fuentes sugeridas de Google Fonts",
  "Display font": "Fuente para títulos",
  "Body font": "Fuente para texto",
  "Make it yours": "Hazlo tuyo",
  "Your story, in your own words.": "Tu historia, en tus propias palabras.",
  "Brand in use": "Tu marca en acción",
  "Learn more about us": "Conoce más sobre nosotros",
  "Generating your brand palette…": "Generando tu paleta de marca…",
  "Could not read this logo. Try another image.": "No pudimos leer este logotipo. Prueba con otra imagen.",
  "Website": "Sitio web",
  "Industry": "Industria",
  "Specify your industry": "Especifica tu industria",
  "Choose an industry": "Elige una industria",
  "Sub-industry": "Subindustria",
  "Choose an industry first": "Elige primero una industria",
  "Choose a sub-industry": "Elige una subindustria",
  "Specify your sub-industry": "Especifica tu subindustria",
  "Fashion & accessories": "Moda y accesorios",
  "Beauty & personal care": "Belleza y cuidado personal",
  "Home & lifestyle": "Hogar y estilo de vida",
  "Electronics & appliances": "Electrónica y electrodomésticos",
  "Grocery & specialty retail": "Supermercados y comercio especializado",
  "Online marketplaces": "Mercados en línea",
  "Restaurants & cafés": "Restaurantes y cafeterías",
  "Food & beverage production": "Producción de alimentos y bebidas",
  "Catering & events": "Catering y eventos",
  "Hotels & accommodation": "Hoteles y alojamiento",
  "Travel & tourism": "Viajes y turismo",
  "Consulting & advisory": "Consultoría y asesoría",
  "Legal services": "Servicios legales",
  "Accounting & tax": "Contabilidad e impuestos",
  "Financial services": "Servicios financieros",
  "Recruitment & staffing": "Reclutamiento y personal",
  "Business support services": "Servicios de apoyo empresarial",
  "Software & SaaS": "Software y SaaS",
  "IT services & cybersecurity": "Servicios de TI y ciberseguridad",
  "AI & data services": "IA y servicios de datos",
  "Hardware & electronics": "Hardware y electrónica",
  "Telecommunications": "Telecomunicaciones",
  "Healthcare & clinics": "Atención médica y clínicas",
  "Dental & optical care": "Atención dental y óptica",
  "Mental health": "Salud mental",
  "Fitness & sports": "Acondicionamiento físico y deportes",
  "Wellness & nutrition": "Bienestar y nutrición",
  "Pharmacy & medical products": "Farmacia y productos médicos",
  "Schools & universities": "Escuelas y universidades",
  "Tutoring & test preparation": "Tutorías y preparación de exámenes",
  "Online learning": "Aprendizaje en línea",
  "Vocational & professional training": "Formación vocacional y profesional",
  "Educational products & services": "Productos y servicios educativos",
  "Residential real estate": "Bienes raíces residenciales",
  "Commercial real estate": "Bienes raíces comerciales",
  "Property management": "Administración de propiedades",
  "Construction & development": "Construcción y desarrollo",
  "Architecture & interior design": "Arquitectura y diseño de interiores",
  "Consumer goods": "Bienes de consumo",
  "Industrial equipment": "Equipo industrial",
  "Automotive & transportation": "Automotriz y transporte",
  "Textiles & apparel": "Textiles y ropa",
  "Materials & packaging": "Materiales y empaques",
  "Electronics manufacturing": "Fabricación de productos electrónicos",
  "Advertising & marketing": "Publicidad y marketing",
  "Design & branding": "Diseño e identidad de marca",
  "Photography & video": "Fotografía y video",
  "Publishing & journalism": "Edición y periodismo",
  "Entertainment & music": "Entretenimiento y música",
  "Arts & culture": "Arte y cultura",
  "Charities & foundations": "Organizaciones benéficas y fundaciones",
  "Community development": "Desarrollo comunitario",
  "Environmental & conservation": "Medio ambiente y conservación",
  "Advocacy & social services": "Incidencia y servicios sociales",
  "Research & education": "Investigación y educación",
  "Mission statement": "Misión",
  "Company details": "Datos de la empresa",
  "Year founded": "Año de fundación",
  "Number of employees": "Número de empleados",
  "Employee brackets": "Rangos de empleados",
  "Micro": "Micro",
  "Small": "Pequeña",
  "Medium-sized": "Mediana",
  "Medium": "Mediana",
  "Large": "Grande",
  "Fewer than 10 employees": "Menos de 10 empleados",
  "10–49 employees": "10–49 empleados",
  "50–249 employees": "50–249 empleados",
  "250+ employees": "250+ empleados",
  "Just me (1)": "Solo yo (1)",
  "Self-employed / non-employer": "Trabajador independiente / sin empleados",
  "2–4 employees": "2–4 empleados",
  "5–9 employees": "5–9 empleados",
  "10–19 employees": "10–19 empleados",
  "20–49 employees": "20–49 empleados",
  "50–99 employees": "50–99 empleados",
  "100–249 employees": "100–249 empleados",
  "250–499 employees": "250–499 empleados",
  "500–999 employees": "500–999 empleados",
  "1,000+ employees": "1,000+ empleados",
  "Operational Profile": "Perfil operativo",
  "Pre-selected based on your team size—adjust anything that doesn't fit.": "Preseleccionado según el tamaño de tu equipo. Ajusta lo que no corresponda.",
  "Founder-led": "Dirigido por sus fundadores",
  "Generalist team": "Equipo generalista",
  "(everyone wears multiple hats)": "(todos desempeñan varias funciones)",
  "Functional departments": "Departamentos funcionales",
  "(sales, ops, finance)": "(ventas, operaciones, finanzas)",
  "Dedicated HR": "Recursos humanos dedicados",
  "Multi-layer management": "Gestión en varios niveles",
  "Multi-site or multinational": "Múltiples sedes o multinacional",
  "Specialized divisions & enterprise governance": "Divisiones especializadas y gobierno corporativo",
  "Reset to tier defaults": "Restablecer según el tamaño del equipo",
  "Not specified": "Sin especificar",
  "Retail & e-commerce": "Comercio minorista y electrónico",
  "Food & hospitality": "Alimentos y hospitalidad",
  "Professional services": "Servicios profesionales",
  "Technology": "Tecnología",
  "Health & wellness": "Salud y bienestar",
  "Education": "Educación",
  "Real estate": "Bienes raíces",
  "Manufacturing": "Manufactura",
  "Creative & media": "Servicios creativos y medios",
  "Nonprofit": "Organización sin fines de lucro",
  "Social Media": "Redes sociales",
  "Connected Channels": "Canales conectados",
  "Image gallery": "Galería de imágenes",
  "Media uploads": "Archivos multimedia",
  "Add images or videos by category. Video introduction accepts one video.": "Agrega imágenes o videos por categoría. La presentación en video admite un solo video.",
  "Video introduction": "Video de presentación",
  "Location(s)": "Ubicación(es)",
  "Uniform(s)": "Uniforme(s)",
  "Staff": "Personal",
  "Equipment": "Equipo",
  "Inventory": "Inventario",
  "Product/Service Menu": "Menú de productos y servicios",
  "Infographics": "Infografías",
  "Content pillars": "Pilares de contenido",
  "Production preferences": "Preferencias de producción",
  "Education and tips": "Educación y consejos",
  "Customer stories": "Historias de clientes",
  "Behind the scenes": "Detrás de cámaras",
  "News and updates": "Noticias y novedades",
  "Community and events": "Comunidad y eventos",
  "Other content pillars": "Otros pilares de contenido",
  "Photography": "Fotografía",
  "Short-form video": "Videos cortos",
  "Long-form video": "Videos largos",
  "Graphics and carousels": "Gráficos y carruseles",
  "Written content": "Contenido escrito",
  "Other production preferences": "Otras preferencias de producción",
  "Improve": "Mejorar",
  "Next Steps": "Próximos pasos",
  "Company Profile": "Perfil de la empresa",
  "Help others Understand the business. Accurate and complete data build trust with visitors.": "Ayuda a otros a entender el negocio. Los datos precisos y completos generan confianza en los visitantes.",
  "Upload your logo": "Sube tu logotipo",
  "Add a mission statement": "Agrega una declaración de misión",
  "Create consitency and maintain visual and verbal identity throughout every campaine and post": "Mantén una identidad visual y verbal coherente en cada campaña y publicación.",
  "Set your brand voice and tone": "Define la voz y el tono de marca",
  "Set colors and typography": "Define los colores y la tipografía",
  "Graphic design language": "Lenguaje de diseño gráfico",
  "Photography and cinematography style": "Estilo de fotografía y cinematografía",
  "Maintain accurate service and product representation throught content and marketing": "Representa con precisión tus productos y servicios en el contenido y el marketing.",
  "Define core offerings": "Define tus ofertas principales",
  "Create pricing tiers": "Crea niveles de precios",
  "Add customer testimonials": "Agrega testimonios de clientes",
  "Marketing & Audience": "Marketing y audiencia",
  "Understand objectives and strategies: who you target and how the campaigns that find them.": "Define los objetivos, las estrategias, tu público y las campañas que lo alcanzan.",
  "Identify target audience & objectives": "Identifica el público objetivo y los objetivos",
  "Customer problems and motivations": "Problemas y motivaciones de los clientes",
  "Communication preferences": "Preferencias de comunicación",
  "Connected Channels strength": "Fortaleza de los canales conectados",
  "Channels are linked so your content and audience stay in sync.": "Los canales están vinculados para mantener sincronizados el contenido y la audiencia.",
  "Connect Facebook": "Conecta Facebook",
  "Link Instagram account": "Vincula la cuenta de Instagram",
  "Integrate WhatApp": "Integra WhatsApp",
  "Media & Content": "Medios y contenido",
  "How rich your gallery and video content is, and how easy it is to browse.": "Evalúa la variedad de tu galería y videos y la facilidad para explorarlos.",
  "Upload an image gallary": "Sube una galería de imágenes",
  "Add video introduction": "Agrega un video de introducción",
  "Esablish Content pillars & production preferences": "Define los pilares de contenido y las preferencias de producción",
  "Marketing": "Marketing",
  "Marketing profile": "Perfil de marketing",
  "Audience, goal and market positioning": "Audiencia, objetivo y posicionamiento de mercado",
  "Assessment tools": "Herramientas de evaluación",
  "Reset sliders": "Restablecer escalas",
  "Make everyday essentials easier": "Facilita lo esencial de cada día",
  "Take your next step with confidence": "Da tu próximo paso con confianza",
  "Create a life you’re excited about": "Crea una vida que te entusiasme",
  "Get your business essentials done": "Resuelve lo esencial de tu negocio",
  "Move your business forward": "Haz avanzar tu negocio",
  "Build a business you’re proud of": "Construye un negocio que te enorgullezca",
  "Simplify the things you need to do": "Simplifica lo que necesitas hacer",
  "Move forward, at home or at work": "Avanza en casa o en el trabajo",
  "Build something you can be proud of": "Construye algo que te enorgullezca",
  "Discover our brand": "Descubre nuestra marca",
  "Get to know us": "Conócenos",
  "Explore our brand by invitation": "Explora nuestra marca por invitación",
  "Follow us": "Síguenos",
  "Join our community": "Únete a nuestra comunidad",
  "Request access to our community": "Solicita acceso a nuestra comunidad",
  "Share your thoughts": "Comparte tus ideas",
  "Join the conversation": "Únete a la conversación",
  "Request a conversation": "Solicita una conversación",
  "Get in touch": "Ponte en contacto",
  "Talk with us": "Habla con nosotros",
  "Request a consultation": "Solicita una consulta",
  "Shop now": "Compra ahora",
  "Explore our offers": "Explora nuestras ofertas",
  "Request access to our offers": "Solicita acceso a nuestras ofertas",
  "Explore what’s new": "Explora las novedades",
  "Discover what’s next": "Descubre lo que viene",
  "Ask about your next opportunity": "Pregunta por tu próxima oportunidad",
  "Market positioning": "Posicionamiento de mercado",
  "Company Bible · Commercial identity": "Biblia de empresa · Identidad comercial",
  "Primary geographic market": "Mercado geográfico principal",
  "Not established": "Sin definir",
  "Local": "Local",
  "Regional": "Regional",
  "National": "Nacional",
  "International": "Internacional",
  "Set unanswered to midpoint": "Fijar las escalas sin responder en el punto medio",
  "Reset": "Restablecer",
  "Copy profile": "Copiar perfil",
  "Profile copied.": "Perfil copiado.",
  "Could not copy the profile.": "No se pudo copiar el perfil.",
  "Edit Marketing": "Editar marketing",
  "Relative price positioning": "Posicionamiento relativo de precios",
  "Budget / affordable": "Económico / asequible",
  "Premium / luxury": "Prémium / lujo",
  "Target market breadth": "Amplitud del mercado objetivo",
  "Mass market": "Mercado masivo",
  "Specialized niche": "Nicho especializado",
  "Customer accessibility": "Accesibilidad para clientes",
  "Open to everyone": "Abierto a todos",
  "Highly exclusive": "Muy exclusivo",
  "Approach to the industry": "Enfoque del sector",
  "Traditional": "Tradicional",
  "Pioneering": "Pionero",
  "Primary value proposition": "Propuesta de valor principal",
  "Functional": "Funcional",
  "Aspirational": "Aspiracional",
  "Competitive approach": "Enfoque competitivo",
  "Established conventions": "Convenciones establecidas",
  "Market differentiation": "Diferenciación en el mercado",
  "Customer experience": "Experiencia del cliente",
  "Efficiency and convenience": "Eficiencia y comodidad",
  "Personalized attention": "Atención personalizada",
  "Customer relationship": "Relación con el cliente",
  "Transactional": "Transaccional",
  "Long-term partnership": "Alianza a largo plazo",
  "Enter a website URL starting with https:// or http://.": "Ingresa una URL de sitio web que comience con https:// o http://.",
  "Coming soon": "Próximamente",
  "Social Profiles": "Perfiles sociales",
  "Add your website and connect the marketing accounts your team uses across channels.": "Agrega tu sitio web y conecta las cuentas de marketing que tu equipo usa en sus canales.",
  "Connect accounts": "Conecta cuentas",
  "Choose the channels that are part of your marketing mix.": "Elige los canales que forman parte de tu estrategia de marketing.",
  "Marketing accounts": "Cuentas de marketing",
  "Facebook Page": "Página de Facebook",
  "Instagram professional account": "Cuenta profesional de Instagram",
  "Company or creator profile": "Perfil de empresa o creador",
  "Video channel": "Canal de video",
  "Short-form video channel": "Canal de video corto",
  "Disconnect": "Desconectar",
  "Connect": "Conectar",
  "Disconnected": "Sin conexión",
  "Connected": "Conectado",
  "Not connected": "No conectado",
  "Connect your marketing channels": "Conecta tus canales de marketing",
  "Import details": "Importar datos",
  "Add a payment method for your selected plan. Review your billing details before confirming.": "Agrega un método de pago para el plan que elegiste. Revisa los datos de facturación antes de confirmar.",
  "Enter the cardholder name.": "Ingresa el nombre del titular de la tarjeta.",
  "Enter a valid card number.": "Ingresa un número de tarjeta válido.",
  "Enter a valid expiration date (MM/YY).": "Ingresa una fecha de vencimiento válida (MM/AA).",
  "The card has expired.": "La tarjeta ha vencido.",
  "Enter a 4-digit security code.": "Ingresa un código de seguridad de 4 dígitos.",
  "Enter a 3-digit security code.": "Ingresa un código de seguridad de 3 dígitos.",
  "Enter a 3- or 4-digit security code.": "Ingresa un código de seguridad de 3 o 4 dígitos.",
  "Enter a valid postal code using 2 to 10 letters or numbers.": "Ingresa un código postal válido de 2 a 10 letras o números.",
  "Use at least one uppercase letter, lowercase letter, number, and special character.": "Usa al menos una letra mayúscula, una minúscula, un número y un carácter especial.",
  "Shape how you reach and serve your customers.": "Define cómo llegas a tus clientes y los atiendes.",
  "Passwords do not match.": "Las contraseñas no coinciden.",
  "1 active campaign": "1 campaña activa",
  "1 Meta platform": "1 plataforma de Meta",
  "3 posts per campaign each week": "3 publicaciones por campaña cada semana",
  "Bulk uploads and drag-and-drop scheduling": "Carga masiva y programación con arrastrar y soltar",
  "Campaign analytics": "Analítica de campañas",
  "2 active campaigns": "2 campañas activas",
  "2 weekly content categories": "2 categorías de contenido semanales",
  "5 posts per campaign each week": "5 publicaciones por campaña cada semana",
  "All Meta platforms with a unified inbox": "Todas las plataformas de Meta con bandeja unificada",
  "Automatic scheduling with drag-and-drop edits": "Programación automática con edición de arrastrar y soltar",
  "AI writing tools": "Herramientas de redacción con IA",
  "5 active campaigns": "5 campañas activas",
  "5 weekly content categories": "5 categorías de contenido semanales",
  "7 posts per campaign each week": "7 publicaciones por campaña cada semana",
  "Automated inbox responses": "Respuestas automáticas en la bandeja",
  "Advanced AI tools": "Herramientas avanzadas de IA",
  "One time $5 credit for each ad platform": "Crédito único de $5 para cada plataforma publicitaria",
  "Starter": "Inicial",
  "Creator": "Creador",
  "Campaigns": "Campañas",
  "Active campaigns (up to 90 days each)": "Campañas activas (hasta 90 días cada una)",
  "Weekly categories (e.g. Monday tips)": "Categorías semanales (p. ej., consejos del lunes)",
  "Platforms & access": "Plataformas y acceso",
  "1 platform": "1 plataforma",
  "All": "Todas",
  "Meta platforms": "Plataformas de Meta",
  "Standard": "Estándar",
  "Early access during beta": "Acceso anticipado en beta",
  "Access to new features and platforms": "Acceso a nuevas funciones y plataformas",
  "Scheduling & posting": "Programación y publicación",
  "Included": "Incluido",
  "Bulk uploads with drag-and-drop scheduling": "Carga masiva y programación con arrastrar y soltar",
  "Maximum posts per campaign per week": "Máximo de publicaciones semanales por campaña",
  "Automatic scheduling with drag-and-drop edits": "Programación automática con edición de arrastrar y soltar",
  "Best time to post": "Mejor horario para publicar",
  "Evergreen post recycling": "Reutilización de publicaciones atemporales",
  "Inbox & analytics": "Bandeja de entrada y analítica",
  "Unified inbox": "Bandeja de entrada unificada",
  "Automated inbox responses": "Respuestas automáticas en la bandeja",
  "AI tools": "Herramientas de IA",
  "Core AI tools": "Herramientas principales de IA",
  "Analytics": "Analítica",
  "AI copywriter": "Redacción con IA",
  "AI image generation": "Generación de imágenes con IA",
  "AI video generation": "Generación de video con IA",
  "Paid advertising": "Publicidad de pago",
  "Paid": "De pago",
  "One time $5 credit. Additional paid": "Crédito único de $5. El uso adicional es de pago.",
  "Additional AI prompts and ad usage are paid. — means unavailable on that plan.": "Las instrucciones de IA y el uso de publicidad adicionales se cobran. — indica que la función no está disponible en ese plan.",
  "a GoodMorning.MX product": "un producto de GoodMorning.MX",
  "Learn More": "Conoce más",
  "Pricing": "Precios",
  "Coming Soon": "Próximamente",
  "Sign in": "Iniciar sesión",
  "GoodMarketing home": "Inicio de GoodMarketing",
  "Main navigation": "Navegación principal",
  "Language": "Idioma",
  "Open Workspace": "Abrir espacio de trabajo",
  "Open your GoodMarketing account to access your workspace.": "Abre tu cuenta de GoodMarketing para acceder a tu espacio de trabajo.",
  "Your workspace is ready. Open GoodMarketing to continue.": "Tu espacio de trabajo está listo. Abre GoodMarketing para continuar.",
  "Language": "Idioma",
  "Onboarding progress": "Progreso de configuración",
  "Plans": "Planes",
  "Account": "Cuenta",
  "Payment": "Pago",
  "Company Setup": "Configuración de empresa",
  "Workspace": "Espacio de trabajo",
  "Plans & Pricing": "Planes y precios",
  "Choose a plan based on how you work. Compare features and find the right fit for your business.": "Elige un plan según tu forma de trabajar. Compara las funciones y encuentra la opción adecuada para tu empresa.",
  "Billing frequency": "Frecuencia de pago",
  "Monthly": "Mensual",
  "Annual": "Anual",
  "Save 15% annually": "Ahorra un 15 % al año",
  "Cancel anytime": "Cancela cuando quieras",
  "For small projects getting started": "Para proyectos pequeños que empiezan",
  "Free": "Gratis",
  "No payment required": "No requiere pago",
  "Guided company setup": "Configuración guiada de la empresa",
  "Brand Brief and visual identity": "Brief de marca e identidad visual",
  "Products and services": "Productos y servicios",
  "Try for free": "Probar gratis",
  "Featured plan": "Plan destacado",
  "For freelancers and startups": "Para profesionales independientes y startups",
  "per user / month": "por usuario al mes",
  "Everything in Starter, plus": "Todo lo de Starter, más",
  "Campaign planning and drafts": "Planificación y borradores de campañas",
  "Content calendar": "Calendario de contenido",
  "Content drafting and review": "Creación y revisión de contenido",
  "Choose Creator": "Elegir Creator",
  "For fast-growing businesses": "Para empresas en crecimiento",
  "Everything in Creator, plus": "Todo lo de Creator, más",
  "Supported social account connections": "Conexión de cuentas sociales compatibles",
  "Scheduling and publishing": "Programación y publicación",
  "Performance reporting": "Informes de rendimiento",
  "Choose Marketing Plus": "Elegir Marketing Plus",
  "Compare plan features": "Comparar funciones de los planes",
  "Plan features": "Funciones de cada plan",
  "Feature": "Función",
  "Company setup and Brand Brief": "Configuración de la empresa y brief de marca",
  "Campaign planning and content calendar": "Planificación de campañas y calendario de contenido",
  "Social connections and publishing": "Conexiones sociales y publicación",
  "Yes": "Sí",
  "Not included": "No incluido",
  "Account Registration": "Registro de cuenta",
  "Create your GoodMarketing account to continue.": "Crea tu cuenta de GoodMarketing para continuar.",
  "Email": "Correo electrónico",
  "Password": "Contraseña",
  "Retype password": "Repite la contraseña",
  "I agree to the Terms of Service and Privacy Policy.": "Acepto los Términos del servicio y el Aviso de privacidad.",
  "Register": "Registrarme",
  "Back to plans": "Volver a los planes",
  "Payment Details": "Datos de pago",
  "Full name": "Nombre completo",
  "Credit card number": "Número de tarjeta",
  "Expiration date": "Vencimiento",
  "ZIP or postal code": "Código postal",
  "I authorize recurring charges for my selected plan.": "Autorizo los cargos recurrentes del plan que elegí.",
  "Confirm payment": "Confirmar pago",
  "Back to account": "Volver a la cuenta",
  "How would you like to get started?": "¿Cómo quieres empezar?",
  "Each option takes you through the same Company Setup.": "Todas las opciones usan la misma configuración de empresa.",
  "Import brand details": "Importar datos de la marca",
  "Start with your website and optional social links.": "Empieza con tu sitio web y, si quieres, agrega enlaces a tus redes sociales.",
  "Fill it in myself": "Completar por mi cuenta",
  "Enter your company and brand details step by step.": "Ingresa los datos de tu empresa y tu marca paso a paso.",
  "Chat with the assistant": "Chatear con el asistente",
  "Describe the business in your own words.": "Describe tu empresa con tus propias palabras.",
  "Website URL": "URL del sitio web",
  "Add": "Agregar",
  "Edit": "Editar",
  "Save": "Guardar",
  "Cancel": "Cancelar",
  "Back": "Atrás",
  "Continue": "Continuar",
  "Optional": "Opcional",
  "Skip for now": "Omitir por ahora",
  "What’s the name of your business, and what does it do?": "¿Cómo se llama tu empresa y a qué se dedica?",
  "Business name": "Nombre de la empresa",
  "e.g. Mar Studio": "p. ej., Mar Studio",
  "Your message": "Tu mensaje",
  "Tell me what you offer": "Cuéntame qué ofreces",
  "Use these answers": "Usar estas respuestas",
  "Company Setup sections": "Secciones de configuración de la empresa",
  "Company": "Empresa",
  "Company basics": "Datos básicos de la empresa",
  "Brand Identity": "Identidad de marca",
  "Products & Services": "Productos y servicios",
  "Locations": "Ubicaciones",
  "Location and Industry": "Ubicación e industria",
  "Review": "Revisión",
  "Suggested details added. Review and edit them below.": "Agregamos datos sugeridos. Revísalos y edítalos a continuación.",
  "Tell us what you do and who you serve.": "Cuéntanos qué haces y a quién atiendes.",
  "What does your business offer?": "¿Qué ofrece tu empresa?",
  "Choose a type": "Elige un tipo",
  "Products": "Productos",
  "Services": "Servicios",
  "What does your business do?": "¿A qué se dedica tu empresa?",
  "Describe what your business does.": "Describe a qué se dedica tu empresa.",
  "Company logo": "Logotipo de la empresa",
  "Browse for a logo": "Busca un logotipo",
  "or drop an image here": "o suelta una imagen aquí",
  "Drop files here": "Suelta archivos aquí",
  "Drop a video here": "Suelta un video aquí",
  "Replace files": "Reemplaza los archivos",
  "Replace video": "Reemplaza el video",
  "{count} files selected": "{count} archivos seleccionados",
  "Choose images or videos.": "Elige imágenes o videos.",
  "Choose one video for your introduction.": "Elige un video para tu presentación.",
  "or browse": "o busca un archivo",
  "Choose one image for your logo.": "Elige una imagen para tu logotipo.",
  "Audience": "Audiencia",
  "Primary goal": "Objetivo principal",
  "Choose an audience": "Elige una audiencia",
  "Consumers": "Consumidores",
  "Businesses": "Empresas",
  "Consumers and businesses": "Consumidores y empresas",
  "Specify your audience": "Especifica tu audiencia",
  "Choose a goal": "Elige un objetivo",
  "Build brand awareness": "Aumentar el reconocimiento de marca",
  "Grow my audience": "Ampliar mi audiencia",
  "Increase engagement": "Aumentar la interacción",
  "Generate leads": "Captar clientes potenciales",
  "Increase sales": "Aumentar las ventas",
  "Retain customers": "Retener clientes",
  "Specify your primary goal": "Especifica tu objetivo principal",
  "Choose how your brand sounds and looks.": "Elige la voz y la identidad visual de tu marca.",
  "Tone": "Tono",
  "No preference": "Sin preferencia",
  "Friendly": "Cercano",
  "Professional": "Profesional",
  "Playful": "Divertido",
  "Formality": "Formalidad",
  "Casual": "Informal",
  "Balanced": "Equilibrado",
  "Formal": "Formal",
  "Logo": "Logotipo",
  "Live brand preview": "Vista previa de la marca",
  "Typography": "Tipografía",
  "Campaign overview": "Resumen de campaña",
  "Spring launch performance": "Rendimiento del lanzamiento de primavera",
  "Compare paid and organic results.": "Compara los resultados pagados y orgánicos.",
  "Impressions · Last 7 days": "Impresiones · Últimos 7 días",
  "Live marketing preview": "Vista previa de marketing",
  "Affordable options": "Opciones económicas",
  "Balanced pricing": "Precios equilibrados",
  "Premium experience": "Experiencia prémium",
  "For a wide audience": "Para un público amplio",
  "For customers with shared needs": "Para clientes con necesidades afines",
  "For a specialized audience": "Para un público especializado",
  "Get the essentials done": "Resuelve lo esencial",
  "Make your next step count": "Haz que tu próximo paso cuente",
  "Build something worth aspiring to": "Construye algo que te inspire",
  "We use proven methods.": "Usamos métodos probados.",
  "We combine proven methods with new ideas.": "Combinamos métodos probados con ideas nuevas.",
  "We bring a new approach to the industry.": "Aportamos un enfoque nuevo al sector.",
  "Expect the standards you know.": "Encuentra los estándares que ya conoces.",
  "We improve on what already works.": "Mejoramos lo que ya funciona.",
  "We offer a distinct alternative.": "Ofrecemos una alternativa diferente.",
  "Get what you need quickly.": "Consigue lo que necesitas rápidamente.",
  "Get a smooth experience with help when needed.": "Disfruta de un proceso sencillo con ayuda cuando la necesites.",
  "Get attention tailored to your needs.": "Recibe atención adaptada a tus necesidades.",
  "Choose what you need, when you need it.": "Elige lo que necesitas cuando lo necesites.",
  "Come back whenever you need us.": "Vuelve cuando nos necesites.",
  "Work with us as a long-term partner.": "Trabaja con nosotros como aliado a largo plazo.",
  "Browse available options": "Consulta las opciones disponibles",
  "Explore your options with us": "Explora tus opciones con nosotros",
  "Request an invitation": "Solicita una invitación",
  "Color palette": "Paleta de colores",
  "Your brand": "Tu marca",
  "Hey, glad you’re here.": "Hola, qué gusto verte.",
  "Welcome. Let’s get to work.": "Te damos la bienvenida. Manos a la obra.",
  "Welcome. We’re pleased to meet you.": "Te damos la bienvenida. Es un placer conocerte.",
  "Our team supports businesses.": "Nuestro equipo apoya a las empresas.",
  "We work with businesses like yours.": "Trabajamos con empresas como la tuya.",
  "We’re here to help you.": "Estamos aquí para ayudarte.",
  "We keep the process simple.": "Hacemos que el proceso sea sencillo.",
  "We help you find a practical way forward.": "Te ayudamos a encontrar una forma práctica de avanzar.",
  "We turn defined objectives into a measurable plan.": "Convertimos objetivos definidos en un plan medible.",
  "Clear steps. Measurable results.": "Pasos claros. Resultados medibles.",
  "Move forward with confidence.": "Avanza con confianza.",
  "Feel proud of what you’re building.": "Siéntete orgulloso de lo que estás creando.",
  "Explore your options": "Explora tus opciones",
  "Take the next step": "Da el siguiente paso",
  "Start today": "Empieza hoy",
  "Add an offering and a photo if you have one.": "Agrega un producto o servicio y una foto si la tienes.",
  "Offering name": "Nombre del producto o servicio",
  "e.g. Brand identity design": "p. ej., diseño de identidad de marca",
  "Offering photo": "Foto del producto o servicio",
  "How do you serve customers?": "¿Cómo atiendes a tus clientes?",
  "Service model": "Modalidad de atención",
  "Choose an option": "Elige una opción",
  "Online": "En línea",
  "Customers visit us": "Los clientes nos visitan",
  "We visit customers": "Visitamos a los clientes",
  "Other": "Otra",
  "Street address": "Dirección",
  "Service area": "Zona de servicio",
  "Continue to Review": "Continuar a la revisión",
  "Return to Review": "Volver a la revisión",
  "Brand Review": "Revisión de marca",
  "Reset all (development only)": "Restablecer todo (solo desarrollo)",
  "Reset this onboarding session?": "¿Restablecer esta sesión de configuración?",
  "This clears onboarding data in this tab and the catalog saved in this browser, then returns you to Plans & Pricing.": "Esto borra los datos de configuración de esta pestaña y el catálogo guardado en este navegador, y te devuelve a Planes y precios.",
  "Reset all": "Restablecer todo",
  "Check your details before opening Workspace.": "Revisa tus datos antes de abrir el espacio de trabajo.",
  "Edit Company": "Editar empresa",
  "Edit Brand": "Editar marca",
  "Edit Offerings": "Editar productos y servicios",
  "Edit Locations": "Editar ubicaciones",
  "Enter a business name before finishing setup.": "Ingresa el nombre de la empresa antes de terminar la configuración.",
  "Finish setup": "Terminar configuración",
  "Overview": "Resumen",
  "Overall Strength": "Fortaleza general",
  "Channels": "Canales",
  "Workspace Overview": "Resumen del espacio de trabajo",
  "Company setup complete.": "La configuración de la empresa está completa.",
  "Open Channels": "Abrir Canales",
  "Connect publishing accounts when you’re ready.": "Conecta las cuentas de publicación cuando estés listo.",
  "Connect Facebook Page": "Conectar página de Facebook",
  "Connect Instagram": "Conectar Instagram",
  "GoodMarketing onboarding": "Configuración de GoodMarketing",
  "No details added": "Sin datos",
  "Goal": "Objetivo",
  "Independent design studio for small businesses.": "Estudio de diseño independiente para pequeñas empresas.",
  "Brand identity design": "Diseño de identidad de marca",
  "billed yearly": "con cobro anual",
  "/ year": "al año",
  "/ month": "al mes",
  "Brand personality": "Personalidad de marca",
  "Brand Bible · Verbal and visual identity": "Biblia de marca · Identidad verbal y visual",
  "{count}/{total} assessed": "{count}/{total} evaluados",
  "Communication formality": "Formalidad de la comunicación",
  "Creative risk tolerance": "Tolerancia al riesgo creativo",
  "Conservative": "Conservador",
  "Bold": "Atrevido",
  "Brand presence": "Presencia de marca",
  "Corporate": "Corporativo",
  "Personal": "Personal",
  "Visual complexity": "Complejidad visual",
  "Minimalist": "Minimalista",
  "Expressive": "Expresivo",
  "Communication temperament": "Temperamento de la comunicación",
  "Serious": "Serio",
  "Emotional expression": "Expresión emocional",
  "Rational": "Racional",
  "Emotional": "Emocional",
  "Language complexity": "Complejidad del lenguaje",
  "Plain language": "Lenguaje sencillo",
  "Highly technical": "Muy técnico",
  "Promotional communication": "Comunicación promocional",
  "Subtle": "Sutil",
  "Assertive": "Enfático",
  "Brand energy": "Energía de marca",
  "Calm and composed": "Sereno y equilibrado",
  "Dynamic and energetic": "Dinámico y enérgico",
  "Mid-range pricing": "Precios de gama media",
  "Segmented market": "Mercado segmentado",
  "Moderately selective": "Moderadamente selectivo",
  "Proven methods with innovation": "Métodos probados con innovación",
  "Functional and aspirational": "Funcional y aspiracional",
  "Incremental differentiation": "Diferenciación gradual",
  "Balanced service experience": "Experiencia de servicio equilibrada",
  "Ongoing relationship": "Relación continua",
  "Value-oriented": "Orientado al valor",
  "Upscale": "Gama alta",
  "Broad audience": "Audiencia amplia",
  "Focused audience": "Audiencia específica",
  "Broadly accessible": "Ampliamente accesible",
  "Selective access": "Acceso selectivo",
  "Incremental improvement": "Mejora gradual",
  "Innovation-led": "Orientado a la innovación",
  "Primarily practical": "Principalmente práctico",
  "Primarily aspirational": "Principalmente aspiracional",
  "Refined standards": "Estándares mejorados",
  "Distinct positioning": "Posicionamiento distintivo",
  "Streamlined service": "Servicio optimizado",
  "Tailored service": "Servicio a medida",
  "Occasional repeat business": "Compras repetidas ocasionales",
  "Loyal customers": "Clientes leales",
  "Conversational": "Conversacional",
  "Professional and approachable": "Profesional y cercano",
  "Polished professional": "Profesional refinado",
  "Cautiously creative": "Creatividad prudente",
  "Balanced experimentation": "Experimentación equilibrada",
  "Adventurous": "Audaz y explorador",
  "Company-led": "Centrado en la empresa",
  "Company and people": "Empresa y personas",
  "People-led": "Centrado en las personas",
  "Simple": "Sencillo",
  "Balanced detail": "Detalle equilibrado",
  "Richly detailed": "Rico en detalles",
  "Reserved": "Reservado",
  "Approachable": "Cercano",
  "Lighthearted": "Desenfadado",
  "Evidence-led": "Basado en evidencia",
  "Reason and emotion": "Razón y emoción",
  "Warm and emotive": "Cálido y emotivo",
  "Accessible terminology": "Terminología accesible",
  "Industry-aware language": "Lenguaje propio del sector",
  "Specialist terminology": "Terminología especializada",
  "Gentle persuasion": "Persuasión suave",
  "Balanced persuasion": "Persuasión equilibrada",
  "Direct promotion": "Promoción directa",
  "Steady": "Constante",
  "Balanced energy": "Energía equilibrada",
  "Lively": "Vivaz",
  "Serve customers through digital channels.": "Atiende a tus clientes por canales digitales.",
  "Serve customers at your business location.": "Atiende a tus clientes en tu establecimiento.",
  "Travel to your customers’ locations.": "Visita a tus clientes en sus ubicaciones.",
  "Use a different service arrangement.": "Utiliza otro modelo de atención.",
  "Founders guide day-to-day decisions.": "Los fundadores guían las decisiones diarias.",
  "A dedicated human resources function.": "Función dedicada de recursos humanos.",
  "Several levels of managers and team leads.": "Varios niveles de gerentes y líderes de equipo.",
  "Operate across locations or countries.": "Opera en distintas ubicaciones o países.",
  "Distinct business units and formal oversight.": "Unidades de negocio diferenciadas y supervisión formal.",
  "Share useful knowledge and practical advice.": "Comparte conocimientos útiles y consejos prácticos.",
  "Showcase what your business offers.": "Muestra lo que ofrece tu negocio.",
  "Share customer experiences and successes.": "Comparte experiencias y logros de tus clientes.",
  "Show how your business works.": "Muestra cómo funciona tu negocio.",
  "Share announcements and milestones.": "Comparte anuncios e hitos.",
  "Highlight events and community activity.": "Destaca eventos y actividades de la comunidad.",
  "Define another content pillar.": "Define otro pilar de contenido.",
  "Create image-led content.": "Crea contenido centrado en imágenes.",
  "Produce brief, engaging video clips.": "Produce videos breves y atractivos.",
  "Produce longer, in-depth videos.": "Produce videos más largos y detallados.",
  "Create designed visuals and multi-slide content.": "Crea gráficos y contenido de varias diapositivas.",
  "Create articles, captions, and posts.": "Crea artículos, textos y publicaciones.",
  "Specify another production format.": "Especifica otro formato de producción.",
  "Not assessed": "Sin evaluar",
  "Your business identity, location, industry and operations.": "La identidad, ubicación, industria y operación de tu empresa.",
  "Your brand personality, colors and typography.": "La personalidad, los colores y la tipografía de tu marca.",
  "Your offerings, their descriptions and supporting media.": "Tus productos y servicios, sus descripciones y materiales multimedia.",
  "Your target audience, goals and market positioning.": "Tu audiencia objetivo, objetivos y posicionamiento de mercado.",
  "Your website and social media presence.": "Tu sitio web y presencia en redes sociales.",
  "Your media library, content pillars and production preferences.": "Tu biblioteca multimedia, pilares de contenido y preferencias de producción.",
};
  let locale = window.openai?.widgetState?.privateContent?.locale === "es" ? "es" : "en";
  const translated = key => locale === "es" ? (spanish[key] ?? key) : key;
  const sourceChannelRows = all('[data-screen="social"] [data-import-channel-rows] > .inline-channel-row');
  sourceChannelRows.forEach(row => {
    const destination = row.querySelector("[data-channel-toggle]")
      ? "[data-setup-social-rows]" : "[data-setup-upcoming-rows]";
    get(destination).append(row.cloneNode(true));
    const channel = row.querySelector("[data-channel-toggle]")?.dataset.channelToggle;
    if (channel) {
      get('[data-overview-account="' + channel + '"] .overview-channel-mark').append(row.querySelector("img").cloneNode(true));
    }
  });
  const setupWebsiteRow = get('[data-screen="social"] .inline-website-row').cloneNode(true);
  const setupWebsiteEditor = get("#website-editor").cloneNode(true);
  setupWebsiteEditor.id = "setup-website-editor";
  setupWebsiteEditor.querySelector("input").id = "setup-website";
  setupWebsiteEditor.querySelector("label").htmlFor = "setup-website";
  setupWebsiteRow.querySelector("[data-website-toggle]").setAttribute("aria-controls", setupWebsiteEditor.id);
  get("[data-setup-website]").replaceWith(setupWebsiteRow, setupWebsiteEditor);
  get("[data-overview-website] .overview-channel-mark").append(setupWebsiteRow.querySelector("svg").cloneNode(true));
  const mediaPhotoCategories = [
    ["locations", "Location(s)"],
    ["uniforms", "Uniform(s)"],
    ["staff", "Staff"],
    ["equipment", "Equipment"],
    ["inventory", "Inventory"],
    ["product-service-menu", "Product/Service Menu"],
    ["infographics", "Infographics"]
  ];
  const galleryUpload = get('[data-file="gallery"]').closest("[data-media-upload]");
  mediaPhotoCategories.forEach(([name, title]) => {
    const upload = galleryUpload.cloneNode(true);
    const input = upload.querySelector("input");
    const hint = upload.querySelector("[data-media-upload-hint]");
    input.dataset.file = name;
    input.setAttribute("aria-label", title);
    hint.id = `${name}-upload-hint`;
    input.setAttribute("aria-describedby", hint.id);
    upload.querySelector("[data-media-upload-selection]").id = `${name}-upload-selection`;
    upload.querySelector("[data-media-upload-title]").textContent = title;
    galleryUpload.parentElement.append(upload);
  });
  const textNodes = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.parentElement.closest("style, script") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    }
  });
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const key = node.nodeValue.trim();
    if (Object.hasOwn(spanish, key)) textNodes.push({ node, key, original: node.nodeValue });
  }
  const attributes = all("[aria-label], [placeholder], [alt], input[readonly]").flatMap(node =>
    ["aria-label", "placeholder", "alt", "value"].flatMap(attribute => {
      const key = node.getAttribute(attribute);
      return key && Object.hasOwn(spanish, key) ? [{ node, attribute, key }] : [];
    })
  );
  all("option:not([value])").forEach(option => { option.value = option.textContent; });
  const selectedLabel = name => field(name).selectedOptions[0]?.value ? field(name).selectedOptions[0].textContent : "";
  const marketingAnswer = name => value(name) === "Other" ? value(name + "-other") : selectedLabel(name);
  const channelConnections = {
    facebook: { connected: false, title: "Facebook Page" },
    instagram: { connected: false, title: "Instagram professional account" }
  };
  function renderChannelConnections() {
    all("[data-channel-toggle]").forEach(button => {
      const key = button.dataset.channelToggle;
      const connection = channelConnections[key];
      const action = translated(connection.connected ? "Disconnect" : "Connect");
      button.textContent = action;
      button.setAttribute("aria-label", action + " · " + translated(connection.title));
      const status = button.closest(".inline-channel-row").querySelector("[data-channel-detail]");
      status.textContent = translated(connection.connected ? "Connected" : "Not connected");
      status.classList.toggle("is-connected", connection.connected);
    });
    renderOverviewAccounts();
  }

  function applyLocale() {
    root.lang = locale;
    textNodes.forEach(({ node, key, original }) => { node.nodeValue = original.replace(key, translated(key)); });
    attributes.forEach(({ node, attribute, key }) => { node.setAttribute(attribute, translated(key)); });
    validateRegistrationPasswords();
    validatePayment();
    all("[data-file-drop-status]").forEach(status => { status.textContent = status.dataset.message ? translated(status.dataset.message) : ""; });
    mediaUploadSelections.forEach(render => render());
    renderEmployeeCount();
    all("[data-locale]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.locale === locale)));
    renderPlanPrices();
    renderNextButtons();
    renderBrandSwatches();
    renderTypographySample();
    assessments.forEach(renderAssessment);
    renderSubIndustries();
    renderReview();
    renderOfferings();
    renderOfferingEditor();
    renderCatalogStorage();
    if (importResult) renderOfferingImport();
    renderBrandSources();
    renderServiceDetails();
    renderWorkspace();
    renderChannelConnections();
    importWebsite.refresh();
    channelWebsite.refresh();
    renderNavigation();
  }
  let plan = "creator";
  let billing = "monthly";
  const planCards = all("[data-plan-card]");
  const money = amount => "$" + amount.toLocaleString(locale === "es" ? "es-MX" : "en-US", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  });
  const brandMark = "/onboarding-preview/next/goodmarketing-mark-v2.png";
  const fullBrandLogo = "/onboarding-preview/next/goodmarketing-logo-full.png";
  all("[data-brand-mark]").forEach(logo => { logo.src = brandMark; });
  all("[data-entry-logo]").forEach(logo => { logo.src = fullBrandLogo; });

  function renderPlanPrices() {
    const annual = billing === "annual";
    all("[data-billing]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.billing === billing));
    });
    planCards.forEach(card => {
      const price = card.querySelector("[data-price-monthly]");
      const amount = Number(price.dataset[annual ? "priceAnnual" : "priceMonthly"]);
      price.textContent = amount ? money(amount) : translated("Free");
      const yearly = card.querySelector("[data-annual-total]");
      if (!yearly) return;
      const total = Math.round(Number(price.dataset.priceAnnual) * 100) * 12 / 100;
      yearly.hidden = !annual;
      yearly.textContent = money(total) + " " + translated("billed yearly");
      if (card.dataset.planCard === (plan === "starter" ? "creator" : plan)) {
        const checkoutAmount = annual ? total : amount;
        get("#payment-summary").textContent = card.querySelector("h2").textContent +
          " · " + money(checkoutAmount) + " " + translated(annual ? "/ year" : "/ month");
      }
    });
  }
  let setupEntry = "start";
  let returnToReview = false;
  let finished = false;
  const manualSteps = steps.filter(step => step !== "review");
  const developmentPreview = ["dev.marketing.goodmorning.mx", "localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
  const accountSteps = ["account", "plans", "payment"];
  const navigationLabels = {
    account: ["Registration", "Registro"], plans: ["Plans & Pricing", "Planes y precios"],
    payment: ["Payment", "Pago"], company: ["Company", "Empresa"],
    brand: ["Brand Identity", "Identidad de marca"], products: ["Products & Services", "Productos y servicios"],
    marketing: ["Marketing", "Marketing"], channels: ["Connected Channels", "Canales conectados"],
    media: ["Media & Content", "Medios y contenido"], importing: ["Import progress", "Progreso de importación"],
    social: ["Connected Channels", "Canales conectados"]
  };
  const ui = (english, spanish) => locale === "es" ? spanish : english;
  const labelFor = key => ui(...navigationLabels[key]);
  let currentPage = "account";
  let setupPath = "";
  let accountComplete = false;
  let setupComplete = false;
  let selectedPlan = false;
  let registrationComplete = false;
  let resumePage = "account";
  let importTimer = 0;
  let highestAccount = 0;
  let highestManual = 0;
  let profileReady = false;
  let profileDatabase;
  let profileRevision = 0;
  let profileWrites = Promise.resolve();
  let profileMessage = ["", ""];

  function renderNavigation() {
    const visiblePage = currentPage === "resume" ? resumePage : currentPage;
    const phase = visiblePage === "review" || returnToReview || visiblePage === "workspace" ? 2
      : accountSteps.includes(visiblePage) ? 0 : 1;
    const phases = [ui("Account", "Cuenta"), ui("Company Setup", "Configuración de empresa"), ui("Review", "Revisión")];
    const phaseGroup = get("[data-phases]");
    phaseGroup.hidden = currentPage === "workspace" || currentPage === "resume";
    phaseGroup.setAttribute("aria-label", ui("Onboarding progress", "Progreso del onboarding"));
    phaseGroup.replaceChildren();
    phases.forEach((name, index) => {
      if (index) {
        const connector = document.createElement("span");
        connector.className = "phase-connector";
        connector.setAttribute("aria-hidden", "true");
        phaseGroup.append(connector);
      }
      const item = document.createElement("span");
      item.className = "onboarding-phase";
      if (index === phase) item.setAttribute("aria-current", "step");
      if (index < phase) item.dataset.complete = "";
      const number = document.createElement("span");
      number.className = "phase-number";
      number.textContent = index < phase ? "✓" : String(index + 1);
      number.setAttribute("aria-hidden", "true");
      item.append(number, document.createTextNode(name));
      phaseGroup.append(item);
    });
    get("[data-appearance]").textContent = root.dataset.theme === "dark" ? "☀" : "☾";
    get("[data-appearance]").setAttribute("aria-label", root.dataset.theme === "dark" ? ui("Light mode", "Modo claro") : ui("Dark mode", "Modo oscuro"));
    if (get("[data-onboarding-status]")) get("[data-onboarding-status]").textContent = ui(...profileMessage);
    get("[data-save-exit]").textContent = currentPage === "resume" ? ui("Resume", "Continuar") : ui("Save & exit", "Guardar y salir");
    get("[data-save-exit]").hidden = currentPage === "workspace";
    const previewNext = get("[data-preview-next]");
    previewNext.hidden = !developmentPreview || ["workspace", "resume", "importing"].includes(currentPage);
    previewNext.textContent = ui("Next (dev) →", "Siguiente (dev) →");
    previewNext.setAttribute("aria-label", ui("Next screen without validation (development only)", "Siguiente pantalla sin validación (solo desarrollo)"));
    const previewBack = get("[data-preview-back]");
    previewBack.hidden = !developmentPreview || ["resume", "importing"].includes(currentPage);
    previewBack.disabled = !previewBackDestination();
    previewBack.textContent = ui("← Back (dev)", "← Atrás (dev)");
    previewBack.setAttribute("aria-label", ui("Previous screen (development only)", "Pantalla anterior (solo desarrollo)"));
    get("#preview-registration [data-go=plans]").hidden = !registrationComplete && !selectedPlan;
    get("[data-resume-heading]").textContent = ui("Progress saved", "Progreso guardado");
    get("[data-resume-description]").textContent = ui("Your company setup is ready to resume on this browser.", "La configuración de tu empresa está lista para continuar en este navegador.");
    get("[data-resume]").textContent = ui("Resume onboarding", "Continuar configuración");
    get("[data-import-heading]").textContent = ui("Importing brand details", "Importando datos de la marca");
    get("[data-import-description]").textContent = ui("Preparing the information available from your selected sources.", "Preparando la información disponible de tus fuentes seleccionadas.");
    const dock = get("[data-approved-dock]");
    const desktop = get("[data-dock-desktop]");
    const mobile = get("[data-dock-mobile]");
    dock.setAttribute("aria-label", ui("Current phase steps", "Pasos de la fase actual"));
    desktop.replaceChildren();
    mobile.replaceChildren();
    let destinations = [];
    let highest = 0;
    if (currentPage !== "resume" && currentPage !== "workspace") {
      if (returnToReview && manualSteps.includes(currentPage)) destinations = [currentPage];
      else if (accountSteps.includes(currentPage)) {
        destinations = accountSteps.filter(step => step !== "payment" || !selectedPlan || plan !== "starter");
        highest = highestAccount;
      } else if (currentPage === "social" || currentPage === "importing") destinations = [currentPage];
      else if (manualSteps.includes(currentPage)) {
        destinations = manualSteps;
        highest = highestManual;
      }
    }
    dock.hidden = !destinations.length;
    if (!destinations.length) return;
    const active = destinations.indexOf(currentPage);
    destinations.forEach((destination, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.dockGo = destination;
      button.textContent = (index < active ? "✓ " : "") + labelFor(destination);
      button.disabled = index > highest || index === active;
      if (index === active) button.setAttribute("aria-current", "step");
      desktop.append(button);
    });
    if (destinations.length === 1) {
      mobile.textContent = labelFor(currentPage);
    } else {
      mobile.append(document.createTextNode(ui("Step", "Paso") + " " + (active + 1) + " " + ui("of", "de") + " " + destinations.length));
      const select = document.createElement("select");
      select.dataset.dockSelect = "";
      select.setAttribute("aria-label", ui("Current step", "Paso actual"));
      destinations.forEach((destination,index) => {
        const option = new Option(labelFor(destination), destination, false, destination === currentPage);
        option.disabled = index > highest;
        select.append(option);
      });
      mobile.append(select);
    }
    get("[data-step=review] .actions [data-go]").textContent = ui("Back", "Atrás");
  }

  function visit(page) {
    if (currentPage === page) return;
    if (returnToReview) return;
    show(page);
  }
  get("[data-approved-dock]").addEventListener("click", event => {
    const button = event.target.closest("[data-dock-go]");
    if (button && !button.disabled) visit(button.dataset.dockGo);
  });
  get("[data-approved-dock]").addEventListener("change", event => {
    if (event.target.matches("[data-dock-select]")) visit(event.target.value);
  });
  get("[data-appearance]").addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    usePageBrandPalette();
    renderNavigation();
    queueProfileSave();
  });
  function previewNextScreen() {
    if (!developmentPreview) return;
    if (returnToReview && manualSteps.includes(currentPage)) {
      returnToReview = false;
      show("review");
      return;
    }
    if (currentPage === "account") {
      registrationComplete = true;
      if (!selectedPlan) show("plans");
      else {
        accountComplete = plan === "starter";
        show(plan === "starter" ? "start" : "payment");
      }
      return;
    }
    if (currentPage === "plans") {
      selectedPlan = true;
      registrationComplete = true;
      accountComplete = plan === "starter";
      show(plan === "starter" ? "start" : "payment");
      return;
    }
    if (currentPage === "payment") {
      accountComplete = true;
      show("start");
      return;
    }
    if (currentPage === "start" || currentPage === "assistant") {
      setupEntry = currentPage;
      setupPath = "manual";
      show("company");
      return;
    }
    if (currentPage === "social") {
      if (importWebsite.saved) channelWebsite.setSaved(importWebsite.saved);
      setupPath = "import";
      setupEntry = "social";
      setupComplete = true;
      show("review");
      return;
    }
    const manualIndex = manualSteps.indexOf(currentPage);
    if (manualIndex >= 0) {
      show(manualSteps[manualIndex + 1] || "review");
      return;
    }
    if (currentPage === "review") {
      finished = true;
      show("workspace");
    }
  }

  function previewBackDestination() {
    if (returnToReview && manualSteps.includes(currentPage)) return "review";
    if (currentPage === "review") return setupPath === "import" ? "social" : "media";
    if (currentPage === "workspace") return "review";
    if (currentPage === "start") return plan === "starter" ? "plans" : "payment";
    if (currentPage === "plans") return "account";
    if (currentPage === "payment") return "plans";
    if (currentPage === "social" || currentPage === "assistant") return "start";
    if (currentPage === "company") return setupEntry;
    const manualIndex = manualSteps.indexOf(currentPage);
    return manualIndex > 0 ? manualSteps[manualIndex - 1] : null;
  }

  function previewBackScreen() {
    if (!developmentPreview) return;
    const destination = previewBackDestination();
    if (!destination) return;
    if (currentPage === "workspace") finished = false;
    returnToReview = false;
    show(destination);
  }

  get("[data-preview-next]").addEventListener("click", previewNextScreen);
  get("[data-preview-back]").addEventListener("click", previewBackScreen);

  function importBrandDetails() {
    if (!importWebsite.reportValidity()) return;
    if (importWebsite.saved) channelWebsite.setSaved(importWebsite.saved);
    setupEntry = "social";
    setupPath = "import";
    show("importing");
    clearTimeout(importTimer);
    importTimer = setTimeout(() => {
      setupComplete = true;
      show("review");
    }, 850);
  }


  const assessments = all(".personality").map(panel => ({
    panel,
    scales: Array.from(panel.querySelectorAll("[data-personality-scale]"))
  }));
  const [brandAssessment, marketAssessment] = assessments;
  const questionGuides = assessments.map(({ panel, scales }) => ({
    panel, index: 0,
    liquidSliders: typeof window.createGuidedLiquidSlider === "function"
      ? scales.map(window.createGuidedLiquidSlider) : [],
    questions: Array.from(panel.querySelectorAll("[data-guided-question]")),
    count: panel.querySelector("[data-guided-question-count]"),
    progress: panel.querySelector("[data-guided-progress]"),
    previous: panel.querySelector("[data-guided-question-prev]"),
    next: panel.querySelector("[data-guided-question-next]")
  }));
  const [brandGuide, marketingGuide] = questionGuides;
  const marketingChoiceIcons = {
    "Consumers": '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    "Businesses": '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18M10 13v2h4v-2"/>',
    "Consumers and businesses": '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M16 15a5 5 0 0 1 6 5v1"/>',
    "Build brand awareness": '<path d="m3 11 15-7v16L3 13zM7 14l2 6h3l-2-5M21 8v8"/>',
    "Grow my audience": '<circle cx="9" cy="7" r="3"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M19 8v8M15 12h8"/>',
    "Increase engagement": '<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 9h10M7 13h7"/>',
    "Generate leads": '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    "Increase sales": '<path d="M3 20h18M5 17l5-5 4 4 7-9M15 7h6v6"/>',
    "Retain customers": '<path d="M5 7H2V4M2 7a10 10 0 0 1 18-1M19 17h3v3M22 17a10 10 0 0 1-18 1"/>',
    "Other": '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'
  };
  const marketingChoiceGroups = all("[data-marketing-choices]");
  marketingChoiceGroups.forEach(group => {
    const select = field(group.dataset.marketingChoices);
    Array.from(select.options).filter(option => option.value).forEach(option => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.dataset.marketingChoice = option.value;
      tile.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        marketingChoiceIcons[option.value] + '</svg><span></span>';
      tile.addEventListener("click", () => {
        select.value = select.value === option.value ? "" : option.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      group.append(tile);
    });
  });
  function renderMarketingChoices() {
    marketingChoiceGroups.forEach(group => {
      const select = field(group.dataset.marketingChoices);
      group.querySelectorAll("[data-marketing-choice]").forEach(tile => {
        tile.setAttribute("aria-pressed", String(select.value === tile.dataset.marketingChoice));
        tile.querySelector("span").textContent = translated(tile.dataset.marketingChoice);
      });
    });
  }

  function renderGuidedQuestion(guide) {
    guide.questions.forEach((question, index) => { question.hidden = index !== guide.index; });
    guide.count.textContent = ui("Question", "Pregunta") + " " +
      (guide.index + 1) + " " + ui("of", "de") + " " + guide.questions.length;
    guide.progress.max = guide.questions.length;
    guide.progress.value = guide.index + 1;
    guide.previous.disabled = guide.index === 0;
    guide.previous.textContent = ui("← Previous question", "← Pregunta anterior");
    guide.next.disabled = guide.index === guide.questions.length - 1;
    guide.next.textContent = ui("Next question →", "Siguiente pregunta →");
    if (guide === marketingGuide) renderMarketingChoices();
    guide.liquidSliders.forEach(slider => slider.sync());
  }
  function moveGuidedQuestion(guide, direction) {
    const nextIndex = guide.index + direction;
    if (nextIndex < 0 || nextIndex >= guide.questions.length) return;
    guide.index = nextIndex;
    renderGuidedQuestion(guide);
    const question = guide.questions[nextIndex];
    const target = question.querySelector('[data-marketing-choice][aria-pressed="true"]')
      || question.querySelector("[data-marketing-choice],input[type=range],select:not([hidden])");
    target.focus({ preventScroll: true });
    queueProfileSave();
  }
  questionGuides.forEach(guide => {
    guide.previous.addEventListener("click", () => moveGuidedQuestion(guide, -1));
    guide.next.addEventListener("click", () => moveGuidedQuestion(guide, 1));
  });

  const identitySample = get("[data-brand-identity-sample]");
  const brandPreviewStyles = get('[data-screen="setup"]').style;
  const typographySpecimens = all(".brand-type-specimen");
  const brandColorSwatches = all("[data-brand-swatch]");
  const pageBrandPalettes = {
    light: { canvas: "#e9f3fa", surface: "#eef8ff", primary: "#00d2ff",
      accent: "#0091ff", text: "#0b2545", muted: "#415875" },
    dark: { canvas: "#0a1020", surface: "#0b2545", primary: "#00d2ff",
      accent: "#7ce8ff", text: "#ffffff", muted: "#a9b9cb" }
  };
  const pageBrandPalette = () => pageBrandPalettes[root.dataset.theme === "light" ? "light" : "dark"];
  const brandColor = role => companyBrandPreview.style.getPropertyValue(`--preview-${role}`) || pageBrandPalette()[role];
  const brandCoreFont = () => companyBrandPreview.style.getPropertyValue("--preview-core-font") || '"Inter", sans-serif';
  const sampleText = (score, low, middle, high) => translated(score <= 3 ? low : score >= 7 ? high : middle);

  function assessmentDirection(scale) {
    const score = Number(scale.value);
    const ends = scale.closest(".personality-scale").querySelector(".personality-ends");
    if (ends.querySelector("[data-liquid-midpoint]")) {
      return ends.children[Math.round(score / Number(scale.max) * (ends.children.length - 1))].textContent;
    }
    if (score === 5) return translated("Balanced");
    return (score < 5 ? ends.firstElementChild : ends.lastElementChild).textContent;
  }

  function assessmentProfile({ scales }) {
    return scales.filter(scale => scale.dataset.assessed).map(scale => {
      const label = scale.closest(".personality-scale").querySelector("label").textContent;
      return `${label} · ${assessmentDirection(scale)} (${scale.value}/${scale.max})`;
    });
  }

  function renderBrandIdentitySample() {
    const scores = Object.fromEntries(brandAssessment.scales.map(scale => [
      scale.id.replace("personality-", ""), scale.valueAsNumber
    ]));
    const { formality, risk, presence, visual, temperament, emotion, language, promotion, energy } = scores;
    identitySample.querySelector("[data-sample-name]").textContent = value("name") || translated("Your brand");
    identitySample.querySelector("[data-sample-headline]").textContent = sampleText(formality,
      "Hey, glad you’re here.", "Welcome. Let’s get to work.", "Welcome. We’re pleased to meet you.");
    identitySample.querySelector("[data-sample-body]").textContent = [
      sampleText(presence, "Our team supports businesses.", "We work with businesses like yours.", "We’re here to help you."),
      sampleText(language, "We keep the process simple.", "We help you find a practical way forward.", "We turn defined objectives into a measurable plan."),
      sampleText(emotion, "Clear steps. Measurable results.", "Move forward with confidence.", "Feel proud of what you’re building.")
    ].join(" ");
    identitySample.querySelector("[data-sample-action]").textContent = sampleText(promotion,
      "Explore your options", "Take the next step", "Start today");
    renderBrandIdentityPalette(risk);
    const core = brandCoreFont();
    const display = companyBrandPreview.style.getPropertyValue("--preview-display-font");
    const headline = formality <= 3 ? (display ? core : '"Manrope", sans-serif')
      : formality >= 7 ? (display || '"Playfair Display", serif') : (display || core);
    brandPreviewStyles.setProperty("--sample-core-font", core);
    brandPreviewStyles.setProperty("--sample-headline-font", headline);
    brandPreviewStyles.setProperty("--sample-headline-weight", formality <= 3 ? "400" : formality >= 7 ? "700" : "600");
    brandPreviewStyles.setProperty("--sample-pattern", String(visual * 0.013));
    brandPreviewStyles.setProperty("--sample-radius", `${4 + temperament * 2.4}px`);
    brandPreviewStyles.setProperty("--sample-headline-size", `${1.375 + energy * 0.095}rem`);
  }

  function renderTypographySample() {
    const core = brandCoreFont();
    const specimenHeading = companyBrandPreview.style.getPropertyValue("--preview-display-font") || core;
    typographySpecimens.forEach(specimen => {
      specimen.style.setProperty("--specimen-core-font", core);
      specimen.style.setProperty("--specimen-heading-font", specimenHeading);
      specimen.querySelector("[data-type-core-font]").textContent = core.split('"')[1];
      const typeHeading = specimen.querySelector("[data-type-heading-font]");
      typeHeading.textContent = specimenHeading.split('"')[1];
      typeHeading.hidden = specimenHeading === core;
      specimen.querySelector("[data-type-metric]").textContent = new Intl.NumberFormat(locale).format(124680);
      if (specimen.classList.contains("overview-type-specimen")) {
        specimen.querySelectorAll(".brand-type-rows dd").forEach(sample => { sample.title = sample.textContent; });
      }
    });
  }

  const marketingAudienceHeadlines = {
    "Consumers": ["Make everyday essentials easier", "Take your next step with confidence", "Create a life you’re excited about"],
    "Businesses": ["Get your business essentials done", "Move your business forward", "Build a business you’re proud of"],
    "Consumers and businesses": ["Simplify the things you need to do", "Move forward, at home or at work", "Build something you can be proud of"]
  };
  const marketingGoalActions = {
    "Build brand awareness": ["Discover our brand", "Get to know us", "Explore our brand by invitation"],
    "Grow my audience": ["Follow us", "Join our community", "Request access to our community"],
    "Increase engagement": ["Share your thoughts", "Join the conversation", "Request a conversation"],
    "Generate leads": ["Get in touch", "Talk with us", "Request a consultation"],
    "Increase sales": ["Shop now", "Explore our offers", "Request access to our offers"],
    "Retain customers": ["Explore what’s new", "Discover what’s next", "Ask about your next opportunity"]
  };

  function renderMarketingSample() {
    const { price, breadth, access, industry, value, competition, experience, relationship } =
      Object.fromEntries(marketAssessment.scales.map(scale => [scale.id.slice("market-".length), scale.valueAsNumber]));
    get("[data-market-sample-meta]").textContent = [
      sampleText(price, "Affordable options", "Balanced pricing", "Premium experience"),
      sampleText(breadth, "For a wide audience", "For customers with shared needs", "For a specialized audience")
    ].join(" · ");
    const audience = marketingAnswer("audience");
    const goal = marketingAnswer("goal");
    const context = get("[data-market-sample-context]");
    context.textContent = [withLabel(translated("Audience"), audience), withLabel(translated("Primary goal"), goal)].filter(Boolean).join(" · ");
    context.hidden = !audience && !goal;
    const headlines = marketingAudienceHeadlines[field("audience").value] ||
      ["Get the essentials done", "Make your next step count", "Build something worth aspiring to"];
    get("[data-market-sample-headline]").textContent = sampleText(value, ...headlines);
    get("[data-market-sample-approach]").textContent = [
      sampleText(industry, "We use proven methods.", "We combine proven methods with new ideas.", "We bring a new approach to the industry."),
      sampleText(competition, "Expect the standards you know.", "We improve on what already works.", "We offer a distinct alternative.")
    ].join(" ");
    get("[data-market-sample-experience]").textContent = [
      sampleText(experience, "Get what you need quickly.", "Get a smooth experience with help when needed.", "Get attention tailored to your needs."),
      sampleText(relationship, "Choose what you need, when you need it.", "Come back whenever you need us.", "Work with us as a long-term partner.")
    ].join(" ");
    const actions = marketingGoalActions[field("goal").value] ||
      ["Browse available options", "Explore your options with us", "Request an invitation"];
    get("[data-market-sample-action]").textContent = sampleText(access, ...actions);
  }

  function renderAssessment({ panel, scales }) {
    const assessedCount = scales.filter(scale => scale.dataset.assessed).length;
    scales.forEach(scale => {
      const rating = scale.dataset.assessed ? `${scale.value}/${scale.max}` : translated("Not assessed");
      scale.setAttribute("aria-valuetext", rating);
      scale.closest(".personality-scale").querySelector("[data-personality-value]").textContent = rating;
    });
    panel.querySelector("[data-personality-progress]").value = assessedCount;
    const count = panel === marketAssessment.panel
      ? get("[data-marketing-tools] [data-personality-count]")
      : panel.querySelector("[data-personality-count]");
    const countText = translated("{count}/{total} assessed")
      .replace("{count}", assessedCount).replace("{total}", scales.length);
    if (count.textContent !== countText) count.textContent = countText;
    if (panel === brandAssessment.panel) {
      renderBrandIdentitySample();
      renderGuidedQuestion(brandGuide);
    } else if (panel === marketAssessment.panel) {
      renderMarketingSample();
      renderGuidedQuestion(marketingGuide);
    }
  }

  assessments.forEach(assessment => {
    assessment.scales.forEach(scale => {
      const assess = event => {
        if (event.type === "click" && scale.dataset.assessed) return;
        scale.dataset.assessed = "true";
        renderAssessment(assessment);
      };
      scale.addEventListener("input", assess);
      scale.addEventListener("click", assess);
    });
  });

  const marketStatus = get("[data-market-status]");

  get("[data-market-midpoint]").addEventListener("click", () => {
    marketAssessment.scales.filter(scale => !scale.dataset.assessed).forEach(scale => {
      scale.value = scale.defaultValue;
      scale.dataset.assessed = "true";
    });
    marketStatus.textContent = "";
    renderAssessment(marketAssessment);
  });

  get("[data-market-reset]").addEventListener("click", () => {
    marketAssessment.scales.forEach(scale => {
      scale.value = scale.defaultValue;
      delete scale.dataset.assessed;
    });
    marketStatus.textContent = "";
    renderAssessment(marketAssessment);
  });

  get("[data-market-copy]").addEventListener("click", async () => {
    const reach = [
      selectedLabel("market-geography"),
      get('[data-service-model][value="online"]').checked ? translated("Online") : ""
    ].filter(Boolean).join(" · ");
    const profile = [
      withLabel(translated("Audience"), marketingAnswer("audience")),
      withLabel(translated("Primary goal"), marketingAnswer("goal")),
      ...assessmentProfile(marketAssessment),
      withLabel(translated("Primary geographic market"), reach)
    ].filter(Boolean);
    try {
      await navigator.clipboard.writeText([translated("Market positioning"), ...profile].join("\n"));
      marketStatus.textContent = translated("Profile copied.");
    } catch {
      marketStatus.textContent = translated("Could not copy the profile.");
    }
  });

  function syncReviewCardExpansion(section) {
    const card = get(`#strength-${section}`);
    const expanded = card.hasAttribute("data-review-expanded");
    const button = get(`[data-review-expand="${section}"]`);
    button.setAttribute("aria-expanded", String(expanded));
    button.querySelector("span").textContent = expanded ? ui("Collapse", "Contraer") : ui("Expand", "Expandir");
    get(`#strength-next-${section}`).hidden = !expanded;
    card.querySelector(".strength-improve").hidden = !expanded;
    get(`[data-${section}-review-more]`).hidden = !expanded;
  }

  function syncProfileReviewDetailsToggle(section) {
    const button = get(`[data-${section}-review-more]`);
    const expanded = !get(`#strength-more-${section}`).hidden;
    button.setAttribute("aria-expanded", String(expanded));
    button.textContent = expanded ? ui("Hide details", "Ocultar detalles") : ui("View details", "Ver detalles");
  }

  function renderCompanyReview() {
    const profileSource = ui("Website header or social profile", "Encabezado del sitio web o perfil social");
    const descriptionSource = ui("About page or social bio", "Página Acerca de o biografía social");
    const logoSource = ui("Website logo or profile image", "Logotipo del sitio web o imagen de perfil");
    const serviceSource = ui("Services or contact page", "Página de servicios o de contacto");
    const addressSource = ui("Contact page or business location", "Página de contacto o ubicación del negocio");
    const marketSource = ui("Service area or business profile location", "Zona de servicio o ubicación del perfil");
    const industrySource = ui("Public business category or offerings", "Categoría pública del negocio u oferta");
    const aboutSource = ui("About page or public profile, if stated", "Página Acerca de o perfil público, si se indica");
    const companySource = ui("Company input", "Datos de la empresa");
    const row = (label, detail, source = companySource, required = false, status = detail ? "provided" : "missing") =>
      ({ label: translated(label), detail, source, required, status });

    const models = serviceModels.filter(option => option.checked);
    const employee = translated(employeeBrackets[employeeCount.valueAsNumber].label);
    const operational = operationalOptions.filter(option => option.checked)
      .map(option => {
        const title = option.nextElementSibling.textContent.trim();
        const qualifier = option.closest("label").querySelector("[data-operational-qualifier]")?.textContent.trim();
        return [title, qualifier].filter(Boolean).join(" ");
      }).join(", ");
    const employeeReviewed = employeeCountConfirmed || employeeCount.value !== employeeCount.defaultValue;
    const operationalReviewed = operationalProfileConfirmed || isOperationalProfileDirty;
    const hasAddress = models.some(option => option.value === "visit-us");
    const hasServiceArea = models.some(option => option.value === "visit-customers");
    const locationRows = [
      row("Service model", models.map(option => option.nextElementSibling.textContent.trim()).join(", "), serviceSource),
      ...(hasAddress ? [row("Street address", value("address"), addressSource)] : []),
      ...(hasServiceArea ? [row("Service area", value("service-area"), marketSource)] : []),
      row("Primary geographic market", selectedLabel("market-geography"), marketSource),
      row("Industry", value("industry") === "Other" ? value("industry-other") : selectedLabel("industry"), industrySource),
      row("Sub-industry", value("sub-industry") === "Other" ? value("sub-industry-other") : selectedLabel("sub-industry"), industrySource)
    ];
    const groups = [
      { name: translated("Company basics"), weight: 35, rows: [
        row("Business name", value("name"), profileSource, true),
        row("Description", value("description"), descriptionSource, true),
        row("Logo", fileNames("logo"), logoSource)
      ]},
      { name: translated("Location and Industry"), weight: 35, rows: locationRows },
      { name: translated("Company details"), weight: 30, rows: [
        row("Mission statement", value("mission"), aboutSource),
        row("Year founded", companyFoundedYear.value && companyFoundedYear.validity.valid ? companyFoundedYear.value : "", aboutSource),
        row("Number of employees", employee, companySource, false, employeeReviewed ? "provided" : "suggested"),
        row("Operational Profile", operational || ui("None selected", "Ninguno seleccionado"), companySource, false,
          operationalReviewed ? "provided" : "suggested")
      ]}
    ];
    renderProfileReviewScore("company", groups);

    const sources = [
      channelWebsite.saved ? translated("Website") + " · " + channelWebsite.saved : "",
      ...Object.values(channelConnections).filter(channel => channel.connected).map(channel => translated(channel.title))
    ].filter(Boolean);
    const sourcePanel = get("[data-company-review-sources]");
    sourcePanel.hidden = !sources.length;
    sourcePanel.replaceChildren();
    if (sources.length) {
      const heading = document.createElement("h4");
      heading.textContent = ui("Available import sources", "Fuentes disponibles para importar");
      const sourceList = document.createElement("p");
      sourceList.textContent = sources.join(" · ");
      const note = document.createElement("p");
      note.className = "sub";
      note.textContent = translated("This preview records website and social details without analyzing their content.");
      sourcePanel.append(heading, sourceList, note);
    }

    renderProfileReviewDetails("company", groups, ui("Confirm in Company details", "Confirma en Datos de la empresa"));
    summary("company", groups.flatMap(group => group.rows).map(item => withLabel(item.label, item.detail)));
  }

  function renderProfileReviewScore(section, groups) {
    const rows = groups.flatMap(group => group.rows);
    const completeCount = rows.filter(item => item.status === "provided").length;
    const progress = groups.map(group => {
      const providedCount = group.rows.filter(item => item.status === "provided").length;
      const earned = Math.round(group.weight * providedCount / group.rows.length);
      return { name: group.name, earned, remaining: group.weight - earned };
    });
    const score = progress.reduce((total, group) => total + group.earned, 0);
    const card = get(`#strength-${section}`);
    const meter = card.querySelector(".strength-score");
    meter.style.setProperty("--strength-value", score + "%");
    meter.setAttribute("aria-valuenow", String(score));
    meter.setAttribute("aria-valuetext", ui(score + "% complete", score + "% completo"));
    const number = document.createTextNode(String(score));
    const percent = document.createElement("span");
    percent.textContent = "%";
    get(`[data-${section}-review-score]`).replaceChildren(number, percent);
    get(`[data-${section}-review-progress]`).textContent = ui("Profile completeness", "Completitud del perfil");
    get(`[data-${section}-review-count]`).textContent = ui(
      completeCount + " of " + rows.length + " applicable details provided",
      completeCount + " de " + rows.length + " datos aplicables proporcionados"
    );
    const next = get(`[data-${section}-review-next]`);
    next.replaceChildren(...progress.map(group => {
      const entry = document.createElement("li");
      const marker = document.createElement("span");
      marker.className = "strength-marker";
      if (group.remaining === 0) {
        entry.dataset.complete = "";
        marker.setAttribute("role", "img");
        marker.setAttribute("aria-label", ui("Complete", "Completo"));
      } else {
        marker.setAttribute("aria-hidden", "true");
      }
      const label = document.createElement("span");
      label.textContent = group.name;
      const weight = document.createElement("span");
      weight.className = "strength-weight";
      weight.textContent = group.remaining ? "(+" + group.remaining + "%)" : "";
      entry.append(marker, label, weight);
      return entry;
    }));
    syncProfileReviewDetailsToggle(section);
    syncReviewCardExpansion(section);
  }

  function renderProfileReviewDetails(section, groups, confirmationSource) {
    const provided = ui("Provided", "Proporcionado");
    const missing = ui("Missing", "Falta");
    const suggested = ui("Suggested", "Sugerido");
    const companySetup = ui("Company Setup", "Configuración de empresa");
    const detailPanel = get(`[data-${section}-review-details]`);
    detailPanel.replaceChildren(...groups.map(group => {
      const section = document.createElement("section");
      section.className = "company-review-group";
      const heading = document.createElement("h4");
      heading.textContent = group.name;
      const list = document.createElement("dl");
      group.rows.forEach(item => {
        const term = document.createElement("dt");
        term.textContent = item.label;
        const definition = document.createElement("dd");
        const answer = document.createElement("span");
        answer.className = "company-review-value";
        answer.textContent = item.detail || ui("Not provided", "Sin proporcionar");
        const meta = document.createElement("div");
        meta.className = "company-review-meta";
        const status = document.createElement("span");
        status.className = "company-review-status";
        status.dataset.status = item.status;
        status.toggleAttribute("data-required", item.required && item.status === "missing");
        status.textContent = item.status === "provided" ? provided : item.status === "suggested" ? suggested : item.required ? translated("Required") : missing;
        const source = document.createElement("span");
        source.className = "company-review-source";
        source.textContent = item.status === "provided" ? companySetup
          : item.status === "suggested" ? confirmationSource
          : ui("Possible source: ", "Posible fuente: ") + item.source;
        meta.append(status, source);
        definition.append(answer, meta);
        if (item.files?.length) {
          const preview = document.createElement("details");
          preview.className = "offering-review-media";
          const toggle = document.createElement("summary");
          toggle.textContent = translated("Preview attachments");
          const attachments = document.createElement("ul");
          attachments.className = "offering-list";
          preview.append(toggle, attachments);
          preview.addEventListener("toggle", () => {
            clearMediaPreviews(attachments);
            attachments.replaceChildren(...(preview.open && preview.isConnected
              ? item.files.map(offeringAttachment) : []));
          });
          definition.append(preview);
        }
        list.append(term, definition);
      });
      section.append(heading, list);
      return section;
    }));
  }

  function renderBrandReview() {
    const brandSource = ui("Brand Identity", "Identidad de marca");
    const row = (label, detail, confirmed, status = confirmed ? "provided" : "suggested") =>
      ({ label, detail, status, source: brandSource });
    const personalityRows = brandAssessment.scales.map(scale => {
      const label = scale.closest(".personality-scale").querySelector("label").textContent;
      const assessed = Boolean(scale.dataset.assessed);
      return row(label, assessed ? `${assessmentDirection(scale)} (${scale.value}/${scale.max})` : translated("Not assessed"), assessed,
        assessed ? "provided" : "missing");
    });
    const colorRows = companyColors.map(input =>
      row(input.closest("label").firstChild.textContent.trim(), input.value.toUpperCase(),
        brandPaletteConfirmed || editedColors.has(input)));
    const fontRows = companyFonts.map(input => {
      const labels = { core: ui("Core brand and UI font", "Fuente principal de marca e interfaz"),
        display: ui("Display font", "Fuente de titulares"), mono: ui("Monospace font", "Fuente monoespaciada") };
      const detail = input.value || translated(input.dataset.companyFont === "display" ? "Use core font" : "None");
      return row(labels[input.dataset.companyFont], detail, brandTypographyConfirmed || editedFonts.has(input));
    });
    const groups = [
      { name: translated("Brand personality"), weight: 35, rows: personalityRows },
      { name: translated("Color palette"), weight: 35, rows: colorRows },
      { name: translated("Typography"), weight: 30, rows: fontRows }
    ];
    renderProfileReviewScore("brand", groups);
    renderProfileReviewDetails("brand", groups, ui("Confirm in Brand Identity", "Confirma en Identidad de marca"));
  }

  function renderProductsReview() {
    const offeringType = selectedOfferingType();
    const activeOffers = activeOfferings();
    const source = translated("Products & Services");
    const row = (label, detail, required = false, files = []) =>
      ({ label, detail, status: detail ? "provided" : "missing", required, source, files });

    const selectedKinds = Object.keys(offeringLabels).filter(canAddOffering);
    const entries = selectedKinds.flatMap(kind => {
      const saved = activeOffers.filter(offering => offering.kind === kind);
      return saved.length ? saved : [{ kind, name: "", description: "", files: [] }];
    });
    if (!entries.length) entries.push({ kind: "", name: "", description: "", files: [] });

    const catalogRows = [];
    const mediaRows = [];
    entries.forEach(offering => {
      const name = offering.name?.trim() || "";
      const typeLabel = offering.kind ? translated(offeringLabels[offering.kind].type) : ui("Offering", "Producto o servicio");
      const context = name || typeLabel;
      const photos = (offering.files || []).filter(file => file.kind === "photo");
      const videos = (offering.files || []).filter(file => file.kind === "video");
      catalogRows.push(
        row(offering.kind ? translated(offeringLabels[offering.kind].name) : translated("Offering name"), name, true),
        row(context + " · " + translated("Description"), offering.description?.trim() || "", true)
      );
      mediaRows.push(
        row(context + " · " + translated("Photos"), offeringMediaCount(photos), false, photos),
        row(context + " · " + translated("Videos"), offeringMediaCount(videos), false, videos)
      );
    });
    const groups = [
      { name: translated("Offering type"), weight: 10, rows: [
        row(translated("Offering type"), offeringType ? translated(offeringType) : "", true)
      ]},
      { name: ui("Offering details", "Detalles de productos y servicios"), weight: 60, rows: catalogRows },
      { name: ui("Offering media", "Multimedia de productos y servicios"), weight: 30, rows: mediaRows }
    ];
    renderProfileReviewScore("products", groups);
    clearMediaPreviews(get("[data-products-review-details]"));
    renderProfileReviewDetails("products", groups, ui("Confirm in Products & Services", "Confirma en Productos y servicios"));
    summary("products", [offeringType && translated(offeringType), offeringCount(activeOffers.length)]);
    get("[data-review-offering-draft]").hidden = !hasOfferingDraft() && !pausedOfferingEdits.size;
  }

  function renderMarketingReview() {
    const source = translated("Marketing");
    const row = (label, detail, assessed = Boolean(detail)) =>
      ({ label, detail, status: assessed ? "provided" : "missing", source });
    const positioningRows = marketAssessment.scales.map(scale => {
      const label = scale.closest(".personality-scale").querySelector("label").textContent;
      const assessed = Boolean(scale.dataset.assessed);
      return row(label, assessed ? `${assessmentDirection(scale)} (${scale.value}/${scale.max})` : translated("Not assessed"), assessed);
    });
    const audience = marketingAnswer("audience");
    const goal = marketingAnswer("goal");
    const groups = [
      { name: translated("Audience"), weight: 20, rows: [row(translated("Audience"), audience)] },
      { name: translated("Primary goal"), weight: 20, rows: [row(translated("Primary goal"), goal)] },
      { name: translated("Market positioning"), weight: 60, rows: positioningRows }
    ];
    renderProfileReviewScore("marketing", groups);
    renderProfileReviewDetails("marketing", groups, ui("Confirm in Marketing", "Confirma en Marketing"));
    summary("marketing", [
      withLabel(translated("Audience"), audience),
      withLabel(translated("Primary goal"), goal),
      ...assessmentProfile(marketAssessment)
    ]);
  }

  function renderChannelsReview() {
    const source = translated("Connected Channels");
    const website = channelWebsite.saved;
    const socialRows = Object.values(channelConnections).map(channel => ({
      label: translated(channel.title),
      detail: translated(channel.connected ? "Connected" : "Not connected"),
      status: channel.connected ? "provided" : "missing",
      source
    }));
    const groups = [
      { name: translated("Website"), weight: 35, rows: [{
        label: translated("Website URL"), detail: website, status: website ? "provided" : "missing", source
      }]},
      { name: translated("Social Media"), weight: 65, rows: socialRows }
    ];
    renderProfileReviewScore("channels", groups);
    renderProfileReviewDetails("channels", groups, ui("Confirm in Connected Channels", "Confirma en Canales conectados"));
    summary("channels", [
      withLabel(translated("Website URL"), website),
      ...Object.values(channelConnections).filter(channel => channel.connected).map(channel => translated(channel.title))
    ]);
  }

  function renderMediaReview() {
    const source = translated("Media & Content");
    const row = (label, detail, files = []) =>
      ({ label: translated(label), detail, status: detail ? "provided" : "missing", source, files });
    const uploads = [
      ["gallery", "Image gallery"],
      ["intro-video", "Video introduction"],
      ...mediaPhotoCategories
    ];
    const uploadRows = uploads.map(([name, label]) => {
      const files = Array.from(get(`[data-file="${name}"]`).files, file => ({
        file, kind: fileMediaType(file) === "video" ? "video" : "photo"
      }));
      return row(label, fileNames(name), files);
    });
    const pillars = mediaChoiceAnswer("content-pillars");
    const preferences = mediaChoiceAnswer("production-preferences");
    const groups = [
      { name: translated("Media uploads"), weight: 60, rows: uploadRows },
      { name: translated("Content pillars"), weight: 20, rows: [row("Content pillars", pillars)] },
      { name: translated("Production preferences"), weight: 20, rows: [row("Production preferences", preferences)] }
    ];
    renderProfileReviewScore("media", groups);
    clearMediaPreviews(get("[data-media-review-details]"));
    renderProfileReviewDetails("media", groups, ui("Confirm in Media & Content", "Confirma en Multimedia y contenido"));
    summary("media", groups.flatMap(group => group.rows).map(item => withLabel(item.label, item.detail)));
  }

  ["company", "brand", "products", "marketing", "channels", "media"].forEach(section => {
    const card = get(`#strength-${section}`);
    const details = get(`#strength-more-${section}`);
    const expand = get(`[data-review-expand="${section}"]`);
    const button = get(`[data-${section}-review-more]`);
    expand.addEventListener("click", () => {
      const expanded = card.toggleAttribute("data-review-expanded");
      if (!expanded) {
        details.hidden = true;
        details.querySelectorAll("details[open]").forEach(panel => { panel.open = false; });
        syncProfileReviewDetailsToggle(section);
      }
      syncReviewCardExpansion(section);
      card.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
    button.addEventListener("click", () => {
      details.hidden = !details.hidden;
      syncProfileReviewDetailsToggle(section);
      const target = details.hidden ? button : details;
      target.scrollIntoView({ block: "nearest", behavior: "instant" });
    });
  });

  const overviewAccountList = get(".overview-accounts");
  window.createAccordionGallery(get(".overview-sections"), {
    defaultIndex: -1,
    expandRatio: 0.52,
    trigger: "hover",
    overlayColor: "#0b0b0c"
  });

  overviewAccountList.addEventListener("click", event => {
    const option = event.target.closest("[data-overview-open-source]");
    if (!option) return;
    const source = option.dataset.overviewOpenSource;
    returnToReview = true;
    show("channels");
    const control = get(source === "website" ? '[data-step="channels"] [data-website-toggle]' : `[data-step="channels"] [data-channel-toggle="${source}"]`);
    control.scrollIntoView({ block: "center" });
    if (source === "website") channelWebsite.open();
    else control.focus({ preventScroll: true });
  });

  function renderOverviewAccounts() {
    const website = channelWebsite.saved;
    const connectedCount = Object.values(channelConnections).filter(connection => connection.connected).length + Number(Boolean(website));
    const total = Object.keys(channelConnections).length + 1;
    get("[data-overview-account-count]").textContent = ui(connectedCount + " of " + total + " sources added", connectedCount + " de " + total + " fuentes añadidas");
    const websiteRow = get("[data-overview-website]");
    websiteRow.hidden = false;
    websiteRow.toggleAttribute("data-connected", Boolean(website));
    websiteRow.title = `${translated("Website")} · ${website || translated("Not connected")}`;
    const websiteAction = websiteRow.querySelector("button");
    websiteAction.setAttribute("aria-label", `${translated(website ? "Edit" : "Add")} · ${websiteRow.title}`);
    websiteAction.title = websiteAction.getAttribute("aria-label");
    get("[data-overview-website-label]").textContent = translated("Website");
    all("[data-overview-account]").forEach(row => {
      const connected = channelConnections[row.dataset.overviewAccount].connected;
      const name = row.dataset.overviewAccount === "facebook" ? "Facebook" : "Instagram";
      row.hidden = false;
      row.toggleAttribute("data-connected", connected);
      row.title = `${name} · ${translated(connected ? "Connected" : "Not connected")}`;
      const action = row.querySelector("button");
      action.setAttribute("aria-label", `${translated(connected ? "Edit" : "Connect")} · ${row.title}`);
      action.title = action.getAttribute("aria-label");
      row.querySelector(".overview-account-label").textContent = name;
    });
    Array.from(overviewAccountList.children).forEach((row, index) => {
      row.style.setProperty("--account-expanded-position", `${(index + 0.5) / total * 100}%`);
    });
  }

  function renderReviewMeters() {
    const sectionMeters = all(".strength-stack .strength-card:not(#strength-overview) .strength-score");
    const overviewScore = Math.round(sectionMeters.reduce((total, meter) => total + Number(meter.getAttribute("aria-valuenow")), 0) / sectionMeters.length);
    const overviewMeter = get("#strength-overview .strength-score");
    overviewMeter.setAttribute("aria-valuenow", String(overviewScore));
    overviewMeter.setAttribute("aria-valuetext", ui(overviewScore + "% complete", overviewScore + "% completo"));
    overviewMeter.style.setProperty("--strength-value", overviewScore + "%");
    const overviewScoreLabel = get("[data-overview-score]");
    overviewScoreLabel.firstChild.nodeValue = String(overviewScore);
    all(".strength-score").forEach(meter => {
      const score = Number(meter.getAttribute("aria-valuenow"));
      let band = "red";
      if (score >= 60) band = "green";
      else if (score >= 45) band = "yellow";
      else if (score >= 36) band = "orange";
      meter.dataset.scoreBand = band;
    });
  }

  function refreshBrandReview() {
    if (currentPage !== "review") return;
    renderBrandReview();
    renderReviewMeters();
  }

  function renderReview() {
    summary("brand", assessmentProfile(brandAssessment));
    renderCompanyReview();
    renderBrandReview();
    renderProductsReview();
    renderMarketingReview();
    renderChannelsReview();
    renderMediaReview();
    renderReviewMeters();
    renderOverviewAccounts();
  }

  function renderNextButtons() {
    all("[data-next]:not([data-offering-continue])").forEach(button => {
      button.textContent = returnToReview ? ui("Save and return to Review", "Guardar y volver a revisión") : translated(button.dataset.next === "review" ? "Continue to Review" : "Continue");
    });
    renderOfferingContinue();
  }

  function renderWorkspace() {
    const status = get("[data-workspace-status]");
    status.textContent = translated(finished
      ? "Your workspace is ready. Open GoodMarketing to continue."
      : "Open your GoodMarketing account to access your workspace.");
    status.classList.toggle("is-ready", finished);
  }

  function show(page) {
    const leavingProducts = !get('[data-step="products"]').hidden && page !== "products";
    currentPage = page;
    if (accountSteps.includes(page)) highestAccount = Math.max(highestAccount, accountSteps.indexOf(page));
    if (manualSteps.includes(page) && !returnToReview) highestManual = Math.max(highestManual, manualSteps.indexOf(page));
    if (page === "review" && !returnToReview) setupComplete = true;
    if (leavingProducts && !offeringEditor.hidden && !hasOfferingDraft()) closeOfferingEditor();
    if (leavingProducts) offeringMedia.querySelectorAll("details[open]").forEach(details => { details.open = false; });
    if (page !== "review") {
      all(":is([data-review-offerings],[data-media-review-details]) details[open]").forEach(details => { details.open = false; });
    }
    if (page !== "resume" && page !== "account" && !get('[data-screen="account"]').hidden) {
      get("#preview-registration").reset();
      validateRegistrationPasswords();
    }
    if (page !== "resume" && page !== "payment" && !get('[data-screen="payment"]').hidden) resetPayment();
    const setup = steps.includes(page);
    const isFinalStage = page === "review" || page === "workspace";
    const isSetupStage = setup || entryPoints.includes(page) || page === "social";
    const stage = isFinalStage ? "review" : isSetupStage ? "start" : page;
    all("[data-screen]").forEach(panel => { panel.hidden = panel.dataset.screen !== (setup ? "setup" : page); });
    all("[data-step]").forEach(panel => { panel.hidden = panel.dataset.step !== page; });
    all(".route [data-go], .steps [data-go]").forEach(button => {
      const current = button.dataset.go === (button.closest(".route") ? stage : page);
      if (current) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    });
    const back = get("[data-company-back]");
    back.dataset.go = setupEntry;
    renderNextButtons();
    if (page === "brand") {
      brandPaletteEditor.append(corePalette);
      brandFontEditor.append(fontOptions);
      renderCompanyFonts();
      if (logoUrl || brandPaletteEditor.open) prepareBrandKit().then(renderBrandSources);
      else renderBrandSources();
    }
    if (page === "review") {
      recommendations.prepend(corePalette, fontOptions);
      get("[data-required]").hidden = true;
      renderBrandSources();
      if (companyLogo.files[0] && recommendations.hidden) showBrandRecommendations();
      renderReview();
    }
    if (page === "workspace") renderWorkspace();
    if (page === "payment" || page === "plans") renderPlanPrices();
    const heading = get(setup ? `[data-step="${page}"] h2` : `[data-screen="${page}"] :is(h1,h2)`);
    heading.setAttribute("tabindex", "-1");
    heading.focus({ preventScroll: true });
    if (leavingProducts || page === "products") heading.scrollIntoView({ block: "start" });
    renderNavigation();
    if (page !== "resume" && page !== "importing") queueProfileSave();
  }

  function createWebsiteEntry(section, editorSelector, onEnterWhileClosed) {
    const row = get(section);
    const editor = row.querySelector(editorSelector);
    const input = editor.querySelector("input");
    const toggle = row.querySelector("[data-website-toggle]");
    const summary = row.querySelector("[data-website-summary]");
    let saved = "";

    function validate() {
      const url = input.value.trim();
      input.setCustomValidity(url && (!/^https?:\/\//i.test(url) || input.validity.typeMismatch)
        ? translated("Enter a website URL starting with https:// or http://.")
        : "");
    }

    function refresh() {
      summary.textContent = saved || translated("Optional");
      const action = translated(saved ? "Edit" : "Add");
      toggle.textContent = action;
      toggle.setAttribute("aria-label", `${action} ${translated("Website URL")}`);
      toggle.setAttribute("aria-expanded", String(!editor.hidden));
      validate();
    }

    function setSaved(url) {
      saved = url;
      input.value = url;
      editor.hidden = true;
      refresh();
    }

    function save() {
      input.value = input.value.trim();
      validate();
      if (!input.value) {
        input.setCustomValidity(translated("Enter a website URL starting with https:// or http://."));
      }
      if (!input.reportValidity()) return;
      setSaved(input.value);
      toggle.focus();
    }

    function open() {
      if (editor.hidden) {
        input.value = saved;
        editor.hidden = false;
        refresh();
      }
      input.focus();
    }

    toggle.addEventListener("click", open);
    editor.querySelector("[data-website-save]").addEventListener("click", save);
    editor.querySelector("[data-website-cancel]").addEventListener("click", () => {
      setSaved(saved);
      toggle.focus();
    });
    input.addEventListener("input", validate);
    input.addEventListener("keydown", event => {
      if (event.key !== "Enter" || event.isComposing) return;
      event.preventDefault();
      if (editor.hidden) onEnterWhileClosed?.();
      else save();
    });

    return {
      get saved() { return saved; },
      open,
      refresh,
      setSaved,
      reportValidity() {
        validate();
        return input.reportValidity();
      }
    };
  }

  const importWebsite = createWebsiteEntry('[data-screen="social"]', "#website-editor",
    () => get("[data-import=sources]").click());
  const channelWebsite = createWebsiteEntry('[data-step="channels"]', "#setup-website-editor");
  const offerings = [];
  const pausedOfferingEdits = new Map();
  const offeringTypes = get("[data-offering-types]");
  const addOfferingButtons = all("[data-add-offering]");
  const offeringEditor = get("[data-offering-editor]");
  const editorOfferingTypes = get("[data-editor-offering-types]");
  const offeringName = offeringEditor.elements.offeringName;
  const offeringDescription = offeringEditor.elements.offeringDescription;
  const offeringContinue = get("[data-offering-continue]");
  const offeringMedia = get("[data-offering-media]");
  const offeringSearch = get("[data-offering-search]");
  const offeringImport = get("[data-offering-import]");
  const openOfferingImport = get("[data-open-offering-import]");
  const offeringCsv = get("[data-offering-csv]");
  const mediaPreviews = new Map();
  const offeringLabels = {
    product: { type: "Product", add: "Add product", edit: "Edit product", save: "Save product", name: "Product name", example: "e.g. Canvas tote" },
    service: { type: "Service", add: "Add service", edit: "Edit service", save: "Save service", name: "Service name", example: "e.g. Brand identity design" }
  };
  let offeringKind = "";
  let editedOffering = null;
  let offeringFiles = [];
  let offeringMediaError = false;
  let changingSavedType = false;
  let removedOffering = null;
  let importResult = null;
  let importRead = 0;
  let catalogDatabase;
  let catalogRevision = 0;
  let catalogStatus = "";
  let catalogWrites = Promise.resolve();
  let catalogWriteNumber = 0;

  function openCatalogDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("goodmarketing-onboarding-preview", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("catalog");
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error("Catalog database unavailable"));
    });
  }

  function catalogTransaction(mode, operation) {
    return new Promise((resolve, reject) => {
      const transaction = catalogDatabase.transaction("catalog", mode);
      const store = transaction.objectStore("catalog");
      const read = store.get("state");
      let result;
      read.onsuccess = () => { result = operation(store, read.result); };
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(transaction.error ?? new Error("Catalog transaction aborted"));
    });
  }

  async function restoreCatalog() {
    const controls = get("[data-offering-controls]");
    controls.inert = true;
    try {
      catalogDatabase = await openCatalogDatabase();
      const state = await catalogTransaction("readonly", (store, value) => value);
      if (state) {
        catalogRevision = state.revision;
        const radio = all("[data-offering-types] input").find(input => input.value === state.type);
        if (radio) radio.checked = true;
        offerings.push(...state.offerings);
        removedOffering = state.removed;
        state.paused.forEach(([index, draft]) => pausedOfferingEdits.set(offerings[index], draft));
        if (state.draft) {
          const offering = offerings[state.draft.index] ?? null;
          openOfferingEditor(state.draft.kind, offering, state.draft, false);
        }
        catalogStatus = "Catalog and drafts saved on this browser.";
      }
    } catch {
      catalogStatus = "Catalog storage is unavailable. Keep this tab open to preserve your work.";
    } finally {
      controls.inert = false;
      renderOfferings();
      renderCatalogStorage();
      renderReview();
    }
  }

  function renderCatalogStorage() {
    const status = get("[data-offering-storage]");
    status.hidden = !catalogStatus;
    status.textContent = translated(catalogStatus);
  }

  function persistCatalog() {
    if (!catalogDatabase) return;
    const state = structuredClone({
      type: selectedOfferingType(),
      offerings,
      removed: removedOffering,
      paused: Array.from(pausedOfferingEdits, ([item, draft]) => [offerings.indexOf(item), draft]),
      draft: hasOfferingDraft() ? { ...offeringDraft(), index: offerings.indexOf(editedOffering) } : null
    });
    const writeNumber = ++catalogWriteNumber;
    catalogStatus = "Saving catalog on this browser…";
    renderCatalogStorage();
    catalogWrites = catalogWrites.then(async () => {
      let message;
      try {
        const revision = await catalogTransaction("readwrite", (store, previous) => {
          const revision = previous?.revision ?? 0;
          if (revision !== catalogRevision) return null;
          store.put({ ...state, revision: revision + 1 }, "state");
          return revision + 1;
        });
        if (revision === null) message = "Catalog changed in another tab. Changes here were not saved.";
        else {
          catalogRevision = revision;
          message = "Catalog and drafts saved on this browser.";
        }
      } catch {
        message = "Catalog storage is unavailable. Keep this tab open to preserve your work.";
      }
      if (writeNumber === catalogWriteNumber) {
        catalogStatus = message;
        renderCatalogStorage();
      }
    });
  }

  const offeringDraft = () => ({
    kind: offeringKind, name: offeringName.value, description: offeringDescription.value, files: offeringFiles
  });

  function hasOfferingDraft() {
    if (offeringEditor.hidden) return false;
    const originalFiles = editedOffering?.files ?? [];
    return Boolean(editedOffering && offeringKind !== editedOffering.kind) ||
      offeringName.value !== (editedOffering?.name ?? "") ||
      offeringDescription.value !== (editedOffering?.description ?? "") ||
      offeringFiles.length !== originalFiles.length ||
      offeringFiles.some((entry, index) => entry !== originalFiles[index]);
  }

  function renderOfferingContinue() {
    const draft = hasOfferingDraft();
    const label = returnToReview
      ? (draft ? "Return to Review with draft" : "Return to Review")
      : (draft ? "Continue with draft" : "Continue to Marketing");
    offeringContinue.textContent = returnToReview && !draft ? ui("Save and return to Review", "Guardar y volver a revisión") : translated(label);
    offeringContinue.classList.toggle("primary", offeringEditor.hidden);
    get("[data-offering-continue-note]").hidden = !draft;
  }

  function setOfferingError(input, showError) {
    get("#" + input.getAttribute("aria-describedby")).hidden = !showError;
    if (showError) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  const selectedOfferingType = () => offeringTypes.querySelector("input:checked")?.value;

  function canAddOffering(kind) {
    const type = selectedOfferingType();
    return type === "Products and services" ||
      (type === "Products" && kind === "product") ||
      (type === "Services" && kind === "service");
  }

  const activeOfferings = () => offerings.filter(offering => canAddOffering(offering.kind));

  function offeringCount(count) {
    if (!count) return translated("No offerings added yet.");
    return translated(count === 1 ? "1 offering" : "{count} offerings").replace("{count}", count);
  }

  function offeringMediaCount(files) {
    const photos = files.filter(entry => entry.kind === "photo").length;
    const videos = files.length - photos;
    return [
      photos && translated(photos === 1 ? "1 photo" : "{count} photos").replace("{count}", photos),
      videos && translated(videos === 1 ? "1 video" : "{count} videos").replace("{count}", videos)
    ].filter(Boolean).join(" · ");
  }

  function offeringDetails(offering) {
    const type = selectedOfferingType() === "Products and services" ? translated(offeringLabels[offering.kind].type) : "";
    return [type, offeringMediaCount(offering.files)].filter(Boolean).join(" · ");
  }

  function offeringButton(label, name, action) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = translated(label);
    button.setAttribute("aria-label", translated(label + " {name}").replace("{name}", () => name));
    button.addEventListener("click", action);
    return button;
  }

  function clearMediaPreviews(container) {
    for (const [element, url] of mediaPreviews) {
      if (!container.contains(element)) continue;
      if (element.tagName === "VIDEO") {
        element.pause();
        element.removeAttribute("src");
        element.load();
      }
      URL.revokeObjectURL(url);
      mediaPreviews.delete(element);
    }
  }

  function setMediaPreview(element, file) {
    const url = URL.createObjectURL(file);
    mediaPreviews.set(element, url);
    element.src = url;
  }

  function offeringAttachment(entry) {
    const row = document.createElement("li");
    row.className = "offering-catalog-row offering-attachment";
    if (entry.kind === "photo") {
      const image = document.createElement("img");
      image.className = "offering-preview-photo";
      image.alt = translated("Photo: {name}").replace("{name}", () => entry.file.name);
      image.loading = "lazy";
      setMediaPreview(image, entry.file);
      const filename = document.createElement("span");
      filename.textContent = entry.file.name;
      row.append(image, filename);
    } else {
      const details = document.createElement("details");
      const toggle = document.createElement("summary");
      const video = document.createElement("video");
      toggle.textContent = entry.file.name;
      video.className = "offering-preview-video";
      video.controls = true;
      video.preload = "metadata";
      details.append(toggle, video);
      details.addEventListener("toggle", () => {
        if (details.open && details.isConnected && !mediaPreviews.has(video)) setMediaPreview(video, entry.file);
        if (!details.open) clearMediaPreviews(details);
      });
      row.append(details);
    }
    return row;
  }

  function renderOfferingRemoval() {
    const bar = get("[data-offering-undo]");
    bar.hidden = !removedOffering;
    get("[data-offering-removal]").textContent = removedOffering
      ? translated("{name} removed.").replace("{name}", () => removedOffering.item.name) : "";
  }

  function renderOfferings() {
    addOfferingButtons.forEach(button => {
      button.hidden = !offeringEditor.hidden || !offeringImport.hidden || !canAddOffering(button.dataset.addOffering);
    });
    openOfferingImport.hidden = !offeringEditor.hidden || !selectedOfferingType();
    openOfferingImport.setAttribute("aria-expanded", String(!offeringImport.hidden));
    renderOfferingRemoval();
    const active = activeOfferings();
    get("[data-offering-inactive]").hidden = active.length === offerings.length;
    get("[data-paused-offering-edits]").hidden = !pausedOfferingEdits.size;
    const list = get("[data-offering-list]");
    const query = offeringSearch.value.trim().toLocaleLowerCase();
    const matches = active.filter(offering =>
      [offering.name, offering.description].some(text => text.toLocaleLowerCase().includes(query)));
    const searchLabel = get("[data-offering-search-label]");
    searchLabel.hidden = active.length < 5 && !query;
    const count = get("[data-offering-count]");
    if (!selectedOfferingType()) count.textContent = translated("Select what your business offers to get started.");
    else count.textContent = matches.length || !query ? offeringCount(active.length) : translated("No matching offerings.");
    list.hidden = !matches.length;
    list.replaceChildren(...matches.map(offering => {
      const row = document.createElement("li");
      row.className = "offering-catalog-row";
      const info = document.createElement("div");
      const name = document.createElement("strong");
      const actions = document.createElement("div");
      actions.className = "offering-row-actions";
      name.textContent = offering.name;
      info.append(name);
      const media = offeringDetails(offering);
      if (media) {
        const details = document.createElement("small");
        details.textContent = media;
        info.append(details);
      }
      actions.append(
        offeringButton(pausedOfferingEdits.has(offering) ? "Resume edit" : "Edit", offering.name,
          () => openOfferingEditor(offering.kind, offering)),
        offeringButton("Remove", offering.name, () => {
          if (!offeringEditor.hidden) return;
          const index = offerings.indexOf(offering);
          removedOffering = { item: offering, index, draft: pausedOfferingEdits.get(offering) };
          pausedOfferingEdits.delete(offering);
          offerings.splice(index, 1);
          renderOfferings();
          persistCatalog();
          get("[data-undo-offering]").focus();
        })
      );
      actions.querySelectorAll("button").forEach(button => { button.disabled = !offeringEditor.hidden; });
      row.append(info, actions);
      return row;
    }));
  }

  function renderOfferingEditor() {
    if (!offeringKind) return;
    const mixed = selectedOfferingType() === "Products and services";
    get("[data-change-offering-type]").hidden = !mixed || !editedOffering || changingSavedType;
    editorOfferingTypes.hidden = !mixed || Boolean(editedOffering && !changingSavedType);
    offeringEditor.elements.editorOfferingType.value = offeringKind;
    const labels = offeringLabels[offeringKind];
    get("[data-offering-editor-title]").textContent = translated(editedOffering ? labels.edit : labels.add);
    get("[data-offering-name-label]").textContent = translated(labels.name);
    get("[data-save-offering]").textContent = translated(labels.save);
    offeringName.placeholder = translated(labels.example);
    const status = get("[data-offering-media-status]");
    status.hidden = !offeringMediaError;
    status.textContent = translated("Choose photo or video files that match the field.");
    offeringMedia.hidden = !offeringFiles.length;
    clearMediaPreviews(offeringMedia);
    offeringMedia.replaceChildren(...offeringFiles.map(entry => {
      const row = offeringAttachment(entry);
      row.append(offeringButton("Remove", entry.file.name, () => {
        offeringFiles.splice(offeringFiles.indexOf(entry), 1);
        renderOfferingEditor();
        renderOfferingContinue();
        persistCatalog();
        offeringEditor.elements[entry.kind === "photo" ? "offeringPhotos" : "offeringVideos"].focus();
      }));
      return row;
    }));
  }

  function changeOfferingKind(kind) {
    offeringKind = kind;
    setOfferingError(offeringName, false);
    setOfferingError(offeringDescription, false);
    renderOfferingEditor();
    renderOfferingContinue();
    persistCatalog();
  }

  function openOfferingEditor(kind, offering = null, restoredDraft = null, focus = true) {
    if (!offeringEditor.hidden || !canAddOffering(kind)) return;
    offeringImport.hidden = true;
    editedOffering = offering;
    const draft = restoredDraft ?? pausedOfferingEdits.get(offering);
    offeringKind = draft?.kind && canAddOffering(draft.kind) ? draft.kind : kind;
    changingSavedType = Boolean(offering && offering.kind !== offeringKind);
    pausedOfferingEdits.delete(offering);
    offeringFiles = [...(draft?.files ?? offering?.files ?? [])];
    offeringMediaError = false;
    offeringEditor.reset();
    setOfferingError(offeringName, false);
    setOfferingError(offeringDescription, false);
    offeringName.value = draft?.name ?? offering?.name ?? "";
    offeringDescription.value = draft?.description ?? offering?.description ?? "";
    offeringEditor.hidden = false;
    renderOfferingEditor();
    renderOfferings();
    renderOfferingContinue();
    if (focus) {
      persistCatalog();
      offeringName.focus();
    }
  }

  function closeOfferingEditor(restoreFocus = true) {
    clearMediaPreviews(offeringMedia);
    offeringEditor.hidden = true;
    const previousKind = offeringKind;
    offeringKind = "";
    editedOffering = null;
    changingSavedType = false;
    offeringFiles = [];
    offeringMediaError = false;
    renderOfferings();
    renderOfferingContinue();
    persistCatalog();
    if (restoreFocus) addOfferingButtons.find(button => button.dataset.addOffering === previousKind)?.focus();
  }

  function saveOffering() {
    if (!canAddOffering(offeringKind)) return false;
    const name = offeringName.value.trim();
    const description = offeringDescription.value.trim();
    setOfferingError(offeringName, !name);
    setOfferingError(offeringDescription, !description);
    if (!name || !description) {
      (!name ? offeringName : offeringDescription).focus();
      return false;
    }
    const offering = { kind: offeringKind, name, description, files: offeringFiles };
    if (editedOffering) offerings[offerings.indexOf(editedOffering)] = offering;
    else offerings.push(offering);
    offeringSearch.value = "";
    closeOfferingEditor();
    return true;
  }

  addOfferingButtons.forEach(button => {
    button.addEventListener("click", () => openOfferingEditor(button.dataset.addOffering));
  });
  offeringTypes.addEventListener("change", () => {
    offeringSearch.value = "";
    if (!offeringEditor.hidden && !canAddOffering(offeringKind)) {
      if (editedOffering) {
        if (hasOfferingDraft()) {
          pausedOfferingEdits.set(editedOffering, offeringDraft());
        }
        closeOfferingEditor(false);
        return;
      }
      changeOfferingKind(selectedOfferingType() === "Products" ? "product" : "service");
    } else if (!offeringEditor.hidden) {
      renderOfferingEditor();
    }
    if (importResult) previewOfferingImport();
    renderOfferings();
    persistCatalog();
  });
  editorOfferingTypes.addEventListener("change", event => {
    if (!editorOfferingTypes.hidden && canAddOffering(event.target.value)) {
      changeOfferingKind(event.target.value);
    }
  });
  get("[data-change-offering-type]").addEventListener("click", () => {
    changingSavedType = true;
    renderOfferingEditor();
    editorOfferingTypes.querySelector("input:checked")?.focus();
  });
  get("[data-undo-offering]").addEventListener("click", () => {
    const { item, index, draft } = removedOffering;
    offerings.splice(index, 0, item);
    if (draft) pausedOfferingEdits.set(item, draft);
    removedOffering = null;
    offeringSearch.value = "";
    renderOfferings();
    persistCatalog();
    addOfferingButtons.find(button => !button.hidden)?.focus();
  });

  function parseOfferingCsv(source) {
    const input = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const rows = [];
    let line = 1;
    let rowStart = line;
    let cells = [];
    // A field may contain commas, line breaks and escaped quotes when enclosed in quotes.
    const field = /[ \t]*(?:"((?:[^"]|"")*)"[ \t]*|([^",\n]*))([,\n]|$)/y;
    for (let index = 0; index < input.length;) {
      field.lastIndex = index;
      const match = field.exec(input);
      if (!match || field.lastIndex === index) return { error: "Check the quotation marks in the CSV.", line };
      const [, quoted, unquoted, delimiter] = match;
      cells.push(quoted === undefined ? unquoted.trim() : quoted.replaceAll('""', '"').trim());
      line += (match[0].match(/\n/g) ?? []).length;
      index = field.lastIndex;
      if (delimiter !== ",") {
        if (cells.some(Boolean)) rows.push({ line: rowStart, cells });
        cells = [];
        rowStart = line;
      }
    }
    if (cells.some(Boolean)) rows.push({ line: rowStart, cells: [...cells, ""] });
    return { rows };
  }

  function previewOfferingImport() {
    const parsed = parseOfferingCsv(offeringCsv.value);
    if (parsed.error) {
      importResult = { error: parsed.error, line: parsed.line };
    } else {
      const [header, ...content] = parsed.rows;
      const columns = header?.cells.map(cell => cell.toLowerCase()) ?? [];
      if (columns.length !== 3 || !["type", "name", "description"].every(key => columns.includes(key)) || !content.length) {
        importResult = { error: "Use the headers type, name, and description and include at least one offering." };
      } else {
        const rows = content.map(({ line, cells }) => {
          const kind = cells[columns.indexOf("type")]?.toLowerCase();
          const name = cells[columns.indexOf("name")];
          const description = cells[columns.indexOf("description")];
          const error = cells.length !== 3 ? "Expected three columns."
            : !Object.hasOwn(offeringLabels, kind) || !canAddOffering(kind) ? "Choose a type that matches what your business offers."
            : !name || !description ? "Name and description are required." : "";
          return { line, kind, name, description, error };
        });
        importResult = { rows };
      }
    }
    renderOfferingImport();
  }

  function renderOfferingImport() {
    const status = get("[data-offering-import-status]");
    const list = get("[data-offering-import-rows]");
    const commit = get("[data-commit-offering-import]");
    const rows = importResult?.rows ?? [];
    const rowLabel = line => translated("Row {row}").replace("{row}", line);
    const ready = rows.length > 0 && rows.every(row => !row.error);
    commit.hidden = !ready;
    status.hidden = !importResult;
    list.hidden = !rows.length;
    if (importResult?.error) {
      status.textContent = [importResult.line && rowLabel(importResult.line), translated(importResult.error)].filter(Boolean).join(" · ");
    } else if (importResult?.imported) {
      status.textContent = translated("{count} offerings imported.").replace("{count}", importResult.imported);
    } else {
      status.textContent = ready ? translated("{count} rows ready to import.").replace("{count}", rows.length)
        : translated("Fix the flagged rows before importing.");
    }
    list.replaceChildren(...rows.map(({ line, kind, name, description, error }) => {
      const row = document.createElement("li");
      const heading = document.createElement("strong");
      heading.textContent = [rowLabel(line), Object.hasOwn(offeringLabels, kind) && translated(offeringLabels[kind].type), name].filter(Boolean).join(" · ");
      row.append(heading);
      if (description) {
        const body = document.createElement("p");
        body.textContent = description;
        row.append(body);
      }
      if (error) {
        const note = document.createElement("p");
        note.className = "offering-error";
        note.textContent = translated(error);
        row.append(note);
      }
      return row;
    }));
  }

  function closeOfferingImport() {
    offeringImport.hidden = true;
    renderOfferings();
    openOfferingImport.focus();
  }

  openOfferingImport.addEventListener("click", () => {
    if (!offeringImport.hidden) {
      closeOfferingImport();
      return;
    }
    offeringImport.hidden = false;
    renderOfferings();
    get("[data-offering-csv-file]").focus();
  });
  get("[data-close-offering-import]").addEventListener("click", closeOfferingImport);
  get("[data-preview-offering-import]").addEventListener("click", previewOfferingImport);
  offeringCsv.addEventListener("input", () => {
    importRead++;
    importResult = null;
    renderOfferingImport();
  });
  get("[data-offering-csv-file]").addEventListener("change", async event => {
    const input = event.currentTarget;
    const file = input.files[0];
    if (!file) return;
    input.value = "";
    const read = ++importRead;
    try {
      const text = await file.text();
      if (read !== importRead) return;
      offeringCsv.value = text;
      previewOfferingImport();
    } catch {
      if (read !== importRead) return;
      importResult = { error: "Could not read this CSV file." };
      renderOfferingImport();
    }
  });
  get("[data-commit-offering-import]").addEventListener("click", () => {
    const rows = importResult?.rows;
    if (!rows?.length || rows.some(row => row.error || !canAddOffering(row.kind))) return;
    offerings.push(...rows.map(({ kind, name, description }) => ({ kind, name, description, files: [] })));
    offeringCsv.value = "";
    offeringSearch.value = "";
    importResult = { imported: rows.length };
    renderOfferingImport();
    renderOfferings();
    persistCatalog();
    openOfferingImport.focus();
  });
  offeringSearch.addEventListener("input", renderOfferings);
  get("[data-cancel-offering]").addEventListener("click", () => closeOfferingEditor());
  [offeringName, offeringDescription].forEach(input => {
    input.addEventListener("input", () => {
      if (input.value.trim()) setOfferingError(input, false);
      renderOfferingContinue();
      persistCatalog();
    });
  });
  offeringEditor.addEventListener("submit", event => {
    event.preventDefault();
    saveOffering();
  });
  [
    { input: offeringEditor.elements.offeringPhotos, kind: "photo", prefix: "image/" },
    { input: offeringEditor.elements.offeringVideos, kind: "video", prefix: "video/" }
  ].forEach(({ input, kind, prefix }) => {
    input.addEventListener("change", () => {
      offeringMediaError = false;
      Array.from(input.files).forEach(file => {
        if (file.type && !file.type.startsWith(prefix)) {
          offeringMediaError = true;
          return;
        }
        const duplicate = offeringFiles.some(entry => entry.kind === kind &&
          entry.file.name === file.name && entry.file.size === file.size && entry.file.lastModified === file.lastModified);
        if (!duplicate) offeringFiles.push({ file, kind });
      });
      input.value = "";
      renderOfferingEditor();
      renderOfferingContinue();
      persistCatalog();
    });
  });

  const companyLogo = get('[data-file="logo"]');
  const logoDrop = get("[data-company-logo-drop]");
  const logoStatus = logoDrop.closest(".company-logo-upload").querySelector("[data-file-drop-status]");
  const logoHint = get("#company-logo-hint");
  const logoReplace = get("#company-logo-replace");
  const logoRemove = get("[data-company-logo-remove]");
  const companyBrandPreview = get("[data-company-brand-preview]");
  const logoPreview = get("[data-company-logo-preview]");
  const companyColors = all("[data-company-color]");
  const companyFonts = all("[data-company-font]");
  const recommendations = get("[data-brand-recommendations]");
  const corePalette = get("[data-core-palette]");
  const brandPaletteEditor = get("[data-brand-palette-editor]");
  const fontOptions = get("[data-font-options]");
  const brandFontEditor = get("[data-brand-font-editor]");
  const fontStylesheet = document.createElement("link");
  fontStylesheet.rel = "stylesheet";
  document.head.append(fontStylesheet);
  let logoUrl = "";
  let reviewedLogoUrl = null;
  let logoEvidence = "";
  const editedColors = new Set();
  const editedFonts = new Set();
  let brandPaletteConfirmed = false;
  let brandTypographyConfirmed = false;
  const brandAppColors = get("[data-brand-app-colors]");
  brandAppColors.addEventListener("change", () => {
    get("[data-brand-app-groups]").hidden = !brandAppColors.checked;
  });

  function renderBrandSources() {
    const hasLogo = Boolean(companyLogo.files[0]);
    const hasWebsite = Boolean(channelWebsite.saved);
    const hasSocial = Object.values(channelConnections).some(connection => connection.connected);
    const available = { logo: hasLogo, website: hasWebsite, social: hasSocial };
    all("[data-brand-source]").forEach(button => {
      button.hidden = available[button.dataset.brandSource] &&
        !(button.dataset.brandSource === "logo" && logoEvidence === "unreadable");
      if (button.dataset.brandSource === "logo") {
        button.textContent = translated(logoEvidence === "unreadable" ? "Replace logo" : "Add a logo");
      }
    });
    const missing = [
      !hasLogo && "logo",
      !hasWebsite && "website",
      !hasSocial && "social profiles"
    ].filter(Boolean).map(translated);
    const notes = [];
    if (missing.length) notes.push(translated("Missing sources: {sources}.").replace("{sources}", missing.join(", ")));
    if (hasWebsite || hasSocial) notes.push(translated("This preview records website and social details without analyzing their content."));
    if (logoEvidence === "unreadable") notes.push(translated("This logo could not be analyzed. Try another image."));
    if (missing.length || notes.length) notes.push(translated("Recommendations use the evidence available."));
    get("[data-brand-source-summary]").textContent = notes.join(" ");
    const editedPrimary = editedColors.has(get('[data-company-color="primary"]'));
    const colorSource = logoEvidence === "sampled"
      ? (editedPrimary ? "Logo-based recommendations are used for unedited colors." : "The primary color is sampled from your logo. The other colors are recommendations.")
      : "Starter colors follow the webpage appearance. Add a readable logo to sample a brand color.";
    get("[data-brand-color-source]").textContent = translated(colorSource);
    get("[data-brand-font-source]").textContent = translated(
      "Font choices are Google Fonts recommendations. Font identity has not been verified."
    );
  }

  function renderCompanyFonts() {
    const families = new Map(["Inter", "Manrope", "Playfair Display"].map(family => [family, new Set([400, 600, 700])]));
    companyFonts.forEach(input => {
      const role = input.dataset.companyFont;
      const property = `--preview-${role}-font`;
      if (!input.value) {
        companyBrandPreview.style.removeProperty(property);
        return;
      }
      const fallback = role === "mono" ? "monospace" : input.value === "Playfair Display" ? "serif" : "sans-serif";
      companyBrandPreview.style.setProperty(property, `"${input.value}", ${fallback}`);
      if (!families.has(input.value)) families.set(input.value, new Set());
      const weights = families.get(input.value);
      weights.add(400);
      if (role !== "mono") {
        weights.add(600);
        weights.add(700);
      }
    });
    const fontQuery = Array.from(families, ([family, weights]) =>
      family.replaceAll(" ", "+") + ":wght@" + Array.from(weights).sort().join(";")
    ).sort();
    const technical = get("[data-brand-tech]");
    technical.hidden = !get('[data-company-font="mono"]').value;
    technical.style.fontFamily = companyBrandPreview.style.getPropertyValue("--preview-mono-font");
    const url = "https://fonts.googleapis.com/css2?family=" + fontQuery.join("&family=") + "&display=swap";
    if (fontStylesheet.href !== url) fontStylesheet.href = url;
    renderTypographySample();
    renderBrandIdentitySample();
  }
  companyFonts.forEach(input => input.addEventListener("change", () => {
    editedFonts.add(input);
    renderCompanyFonts();
    refreshBrandReview();
  }));

  companyColors.forEach(picker => {
    const hex = picker.closest(".company-swatch").querySelector('input[type="text"]');
    const syncHex = () => { hex.value = picker.value.toUpperCase(); };
    picker.addEventListener("input", () => {
      editedColors.add(picker);
      syncHex();
      renderCompanyPreviewColors();
      refreshBrandReview();
    });
    hex.addEventListener("input", () => {
      if (/^#?[\da-f]{6}$/i.test(hex.value)) {
        picker.value = "#" + hex.value.replace(/^#/, "");
        editedColors.add(picker);
        renderCompanyPreviewColors();
        refreshBrandReview();
      }
    });
    hex.addEventListener("blur", syncHex);
  });

  const colorHex = rgb => "#" + rgb.map(channel => Math.round(channel).toString(16).padStart(2, "0")).join("");
  const hexRgb = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16));
  const chroma = rgb => Math.max(...rgb) - Math.min(...rgb);
  const colorDistance = (a, b) => Math.hypot(...a.map((channel, index) => channel - b[index]));
  const mixColor = (a, b, amount) => a.map((channel, index) => Math.round(channel + (b[index] - channel) * amount));
  const luminance = rgb => rgb.map(channel => channel / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
  const contrast = (a, b) => {
    const levels = [luminance(a), luminance(b)];
    return (Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05);
  };

  function readableInk(background, preferred) {
    if (contrast(background, preferred) >= 4.5) return preferred;
    const white = [255, 255, 255];
    const black = [0, 0, 0];
    return contrast(background, white) > contrast(background, black) ? white : black;
  }

  function renderBrandSwatches() {
    const overviewType = get(".overview-type-specimen");
    ["text", "muted"].forEach(role => {
      const ink = readableInk(hexRgb(pageBrandPalette().surface), hexRgb(brandColor(role)));
      overviewType.style.setProperty(`--overview-type-${role}`, `rgb(${ink.join(", ")})`);
    });
    brandColorSwatches.forEach(swatch => {
      const hex = brandColor(swatch.dataset.brandSwatch);
      const role = translated(swatch.dataset.colorLabel);
      const hexLabel = hex.toUpperCase();
      const label = role + " · " + hexLabel;
      swatch.style.backgroundColor = hex;
      swatch.style.setProperty("--brand-swatch-color", hex);
      swatch.dataset.swatchLabel = role;
      if (swatch.closest(".overview-palette")) {
        const compactLabels = {
          primary: ui("Primary", "Primario"), accent: ui("Accent", "Acento"),
          canvas: translated("Canvas"), surface: translated("Surface"),
          text: ui("Text", "Texto"), muted: ui("Muted", "Atenuado")
        };
        swatch.dataset.overviewSwatchLabel = compactLabels[swatch.dataset.brandSwatch];
      }
      swatch.dataset.swatchHex = hexLabel;
      swatch.setAttribute("aria-label", label);
      swatch.title = label;
    });
  }

  function renderBrandIdentityPalette(risk) {
    const palette = Object.fromEntries(Object.keys(pageBrandPalette()).map(role => [role, hexRgb(brandColor(role))]));
    const { canvas, surface, primary, accent, text, muted } = palette;
    const accentBlend = mixColor(primary, accent, risk / 10);
    const contrastTarget = readableInk(surface, surface);
    const sampleAccent = mixColor(accentBlend, contrastTarget, (10 - risk) * 0.015);
    const sampleColors = {
      surface,
      edge: mixColor(canvas, primary, 0.45),
      accent: sampleAccent,
      text: readableInk(surface, text),
      muted: readableInk(surface, muted),
      name: readableInk(surface, primary),
      "action-ink": readableInk(sampleAccent, text)
    };
    Object.entries(sampleColors).forEach(([role, rgb]) => {
      brandPreviewStyles.setProperty(`--sample-${role}`, colorHex(rgb));
    });
  }

  function updateBrandPalette(palette) {
    companyColors.forEach(input => {
      if (editedColors.has(input)) return;
      const color = palette[input.dataset.companyColor];
      input.value = color;
      input.closest(".company-swatch").querySelector('input[type="text"]').value = color.toUpperCase();
    });
    renderCompanyPreviewColors();
  }

  function usePageBrandPalette() {
    if (!companyLogo.files[0]) updateBrandPalette(pageBrandPalette());
  }

  function renderCompanyPreviewColors() {
    companyColors.forEach(input => {
      companyBrandPreview.style.setProperty(`--preview-${input.dataset.companyColor}`, input.value);
    });
    const accent = get('[data-company-color="accent"]').value;
    const rgb = hexRgb(accent);
    const actionText = contrast(rgb, [255, 255, 255]) > contrast(rgb, [0, 0, 0]) ? "#ffffff" : "#000000";
    companyBrandPreview.style.setProperty("--preview-action-text", actionText);
    renderBrandSwatches();
    renderBrandIdentitySample();
  }

  function logoColors(image) {
    const canvas = document.createElement("canvas");
    const scale = 128 / Math.max(image.naturalWidth, image.naturalHeight);
    const width = canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    const height = canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0, width, height);
    const { data } = context.getImageData(0, 0, width, height);
    const bins = new Map();
    let edgePixels = 0;
    for (let index = 0; index < data.length; index += 4) {
      const x = (index / 4) % width;
      const y = Math.floor(index / 4 / width);
      const edge = x === 0 || x === width - 1 || y === 0 || y === height - 1;
      if (edge) edgePixels++;
      if (data[index + 3] < 160) continue;
      const rgb = Array.from(data.subarray(index, index + 3));
      const key = rgb.map(channel => channel >> 5).join(",");
      if (!bins.has(key)) bins.set(key, { sum: [0, 0, 0], count: 0, edge: 0 });
      const bin = bins.get(key);
      rgb.forEach((channel, part) => { bin.sum[part] += channel; });
      bin.count++;
      if (edge) bin.edge++;
    }
    const colors = Array.from(bins.values(), bin => ({
      ...bin, rgb: bin.sum.map(channel => Math.round(channel / bin.count))
    }));
    if (!colors.length) throw new Error("No visible logo pixels");
    const background = colors.find(color => color.edge > edgePixels * 0.65);
    const foreground = background
      ? colors.filter(color => colorDistance(color.rgb, background.rgb) > 38)
      : colors;
    return (foreground.length ? foreground : colors).sort((a, b) =>
      b.count * (0.25 + chroma(b.rgb) / 255) - a.count * (0.25 + chroma(a.rgb) / 255)
    ).map(color => color.rgb);
  }

  function suggestCompanyBrand(colors) {
    const primary = colors[0];
    const light = mixColor([248, 248, 245], primary, 0.035);
    const dark = mixColor([20, 23, 29], primary, 0.07);
    const hasAccentContrast = rgb => contrast(rgb, light) >= 3 && contrast(rgb, dark) >= 3;
    const secondary = colors.find(rgb =>
      chroma(rgb) > 40 && colorDistance(rgb, primary) > 75 && hasAccentContrast(rgb));
    // Shift the hue slightly when the logo supplies only one strong color.
    const accentSeed = chroma(primary) < 32
      ? [37, 116, 201]
      : mixColor(primary, [primary[2], primary[0], primary[1]], 0.32);
    let accent = secondary ?? accentSeed;
    const target = luminance(accent) > 0.2 ? [0, 0, 0] : [255, 255, 255];
    for (let step = 1; !hasAccentContrast(accent) && step <= 20; step++) {
      accent = mixColor(accentSeed, target, step / 20);
    }
    const palette = {
      canvas: mixColor(light, dark, 0.045),
      surface: light,
      primary,
      accent,
      text: dark,
      muted: mixColor(dark, light, 0.28)
    };
    renderCompanyFonts();
    updateBrandPalette(Object.fromEntries(Object.entries(palette).map(([role, rgb]) => [role, colorHex(rgb)])));
  }

  function setFileDropStatus(status, message) {
    status.dataset.message = message;
    status.textContent = message ? translated(message) : "";
  }

  function showLogoPreview(visible) {
    logoPreview.hidden = !visible;
    all("[data-live-preview-logo]").forEach(image => {
      image.hidden = !visible;
      if (visible) image.src = logoUrl;
      else image.removeAttribute("src");
    });
    get("[data-overview-add-logo]").hidden = visible;
    logoHint.hidden = visible;
    logoReplace.hidden = !visible;
    companyLogo.setAttribute("aria-describedby", `company-logo-optional ${visible ? logoReplace.id : logoHint.id} company-logo-status`);
  }

  function fileMediaType(file) {
    if (file.type && file.type !== "application/octet-stream") return file.type.split("/")[0];
    if (/\.(mp4|m4v|mov|webm|ogv|ogg|avi|mkv|mpeg|mpg|3gp|wmv)$/i.test(file.name)) return "video";
    if (/\.(png|jpe?g|gif|webp|avif|heic|heif|bmp|tiff?|svg|ico)$/i.test(file.name)) return "image";
    return "";
  }

  function enableFileDrop(drop, input, status, invalidMessage) {
    const acceptedTypes = input.accept.split(",").map(type => type.trim().split("/")[0]);
    const acceptsFiles = files => (input.multiple || files.length <= 1) &&
      Array.from(files).every(file => acceptedTypes.includes(fileMediaType(file)));
    let selectedFiles = input.files;
    input.addEventListener("change", event => {
      if (!acceptsFiles(input.files)) {
        input.files = selectedFiles;
        event.stopImmediatePropagation();
        setFileDropStatus(status, invalidMessage);
        return;
      }
      selectedFiles = input.files;
    });
    drop.addEventListener("dragover", event => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      drop.setAttribute("data-dragging", "");
    });
    drop.addEventListener("dragleave", event => {
      if (!drop.contains(event.relatedTarget)) drop.removeAttribute("data-dragging");
    });
    drop.addEventListener("drop", event => {
      event.preventDefault();
      drop.removeAttribute("data-dragging");
      const { files } = event.dataTransfer;
      if (!files.length || !acceptsFiles(files)) {
        setFileDropStatus(status, invalidMessage);
        return;
      }
      input.files = files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  enableFileDrop(logoDrop, companyLogo, logoStatus, "Choose one image for your logo.");

  companyLogo.addEventListener("change", () => {
    if (logoUrl) URL.revokeObjectURL(logoUrl);
    const file = companyLogo.files[0];
    logoRemove.hidden = !file;
    logoUrl = file ? URL.createObjectURL(file) : "";
    logoEvidence = "";
    brandPaletteConfirmed = false;
    recommendations.hidden = true;
    get("[data-show-brand-kit]").hidden = false;
    setFileDropStatus(logoStatus, "");
    showLogoPreview(false);
    if (file) logoPreview.src = logoUrl;
    else {
      logoPreview.removeAttribute("src");
      usePageBrandPalette();
    }
  });
  logoRemove.addEventListener("click", () => {
    companyLogo.value = "";
    companyLogo.dispatchEvent(new Event("change", { bubbles: true }));
    companyLogo.focus();
  });
  logoPreview.addEventListener("load", () => showLogoPreview(true));
  logoPreview.addEventListener("error", () => setFileDropStatus(logoStatus, "Could not read this logo. Try another image."));

  const mediaUploadSelections = all("[data-media-upload]").map(upload => {
    const drop = upload.querySelector(".file-drop");
    const input = drop.querySelector("input");
    const status = upload.querySelector("[data-file-drop-status]");
    const hint = drop.querySelector("[data-media-upload-hint]");
    const selection = drop.querySelector("[data-media-upload-selection]");
    const filename = selection.querySelector("[data-media-upload-name]");
    const image = drop.querySelector("img.file-drop-preview");
    const video = drop.querySelector("video.file-drop-preview");
    let preview = null;
    let previewUrl = "";

    function renderSelection() {
      const { files } = input;
      hint.hidden = Boolean(files.length);
      selection.hidden = !files.length;
      input.setAttribute("aria-describedby", files.length ? selection.id : hint.id);
      filename.textContent = files.length > 1
        ? translated("{count} files selected").replace("{count}", files.length)
        : files[0]?.name || "";
    }

    enableFileDrop(drop, input, status, input.multiple ? "Choose images or videos."
      : "Choose one video for your introduction.");
    input.addEventListener("change", () => {
      setFileDropStatus(status, "");
      if (preview) {
        preview.hidden = true;
        preview.removeAttribute("src");
        if (preview === video) video.load();
        URL.revokeObjectURL(previewUrl);
      }
      const file = input.files[0];
      preview = file ? (fileMediaType(file) === "video" ? video : image) : null;
      previewUrl = file ? URL.createObjectURL(file) : "";
      if (preview) preview.src = previewUrl;
      renderSelection();
    });
    image?.addEventListener("load", () => { image.hidden = preview !== image; });
    video.addEventListener("loadedmetadata", () => { video.hidden = preview !== video; });
    return renderSelection;
  });

  async function prepareBrandKit() {
    const currentLogo = logoUrl;
    if (currentLogo === reviewedLogoUrl) return true;
    let colors;
    if (currentLogo) {
      try {
        await logoPreview.decode();
        if (currentLogo !== logoUrl) return false;
        colors = logoColors(logoPreview);
      } catch {}
    }
    if (currentLogo !== logoUrl) return false;
    if (reviewedLogoUrl !== currentLogo) {
      logoEvidence = colors ? "sampled" : currentLogo ? "unreadable" : "";
      if (colors) suggestCompanyBrand(colors);
      else updateBrandPalette(pageBrandPalette());
      reviewedLogoUrl = currentLogo;
    }
    return true;
  }

  async function showBrandRecommendations(focus = false) {
    const trigger = get("[data-show-brand-kit]");
    trigger.disabled = true;
    const ready = await prepareBrandKit();
    trigger.disabled = false;
    if (!ready) return;
    recommendations.hidden = false;
    trigger.hidden = true;
    renderBrandSources();
    refreshBrandReview();
    if (focus) {
      get("[data-brand-color-source]").setAttribute("tabindex", "-1");
      get("[data-brand-color-source]").focus();
    }
  }
  get("[data-show-brand-kit]").addEventListener("click", () => showBrandRecommendations(true));
  brandPaletteEditor.addEventListener("toggle", () => {
    if (brandPaletteEditor.open) prepareBrandKit().then(renderBrandSources);
  });

  const companyDescription = field("description");
  const companyDescriptionError = get("#company-description-error");
  const companyFoundedYear = field("founded-year");
  companyFoundedYear.max = String(new Date().getFullYear());
  const employeeCount = field("employee-count");
  const headcountTiers = {
    micro: { name: "Micro", description: "Fewer than 10 employees", defaults: ["founder_led", "generalist_team"] },
    small: { name: "Small", description: "10–49 employees", defaults: ["founder_led", "functional_departments"] },
    medium: { name: "Medium", description: "50–249 employees", defaults: ["functional_departments", "dedicated_hr", "multi_layer_management"] },
    large: { name: "Large", description: "250+ employees", defaults: ["functional_departments", "dedicated_hr", "multi_layer_management", "multi_site", "enterprise_governance"] }
  };
  const employeeBrackets = [
    { id: "solo", shortLabel: "1", label: "Just me (1)", tier: "micro", subtitle: "Self-employed / non-employer" },
    { id: "2-4", shortLabel: "2–4", label: "2–4 employees", tier: "micro" },
    { id: "5-9", shortLabel: "5–9", label: "5–9 employees", tier: "micro" },
    { id: "10-19", shortLabel: "10–19", label: "10–19 employees", tier: "small" },
    { id: "20-49", shortLabel: "20–49", label: "20–49 employees", tier: "small" },
    { id: "50-99", shortLabel: "50–99", label: "50–99 employees", tier: "medium" },
    { id: "100-249", shortLabel: "100–249", label: "100–249 employees", tier: "medium" },
    { id: "250-499", shortLabel: "250–499", label: "250–499 employees", tier: "large" },
    { id: "500-999", shortLabel: "500–999", label: "500–999 employees", tier: "large" },
    { id: "1000+", shortLabel: "1,000+", label: "1,000+ employees", tier: "large" }
  ];
  const operationalOptions = all('input[name="operational-profile"]');
  const resetProfile = get("[data-reset-profile]");
  const headcountStops = get("[data-headcount-stops]");
  let activeHeadcountTier;
  let isOperationalProfileDirty = false;
  let employeeCountConfirmed = false;
  let operationalProfileConfirmed = false;

  const stopButtons = employeeBrackets.map((bracket, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.bracket = bracket.id;
    button.style.setProperty("--stop-position", `${index / (employeeBrackets.length - 1) * 100}%`);
    button.toggleAttribute("data-mobile-label", [0, 3, 5, 7, 9].includes(index));
    const label = document.createElement("span");
    label.textContent = bracket.shortLabel;
    button.append(label);
    button.addEventListener("click", () => {
      employeeCount.value = String(index);
      employeeCountConfirmed = true;
      renderEmployeeCount();
      queueProfileSave();
    });
    return button;
  });
  headcountStops.replaceChildren(...stopButtons);

  function applyOperationalDefaults() {
    const defaults = headcountTiers[activeHeadcountTier].defaults;
    operationalOptions.forEach(option => { option.checked = defaults.includes(option.value); });
    isOperationalProfileDirty = false;
    operationalProfileConfirmed = false;
    resetProfile.hidden = true;
  }

  function renderEmployeeCount() {
    const index = employeeCount.valueAsNumber;
    const bracket = employeeBrackets[index];
    const tier = headcountTiers[bracket.tier];
    if (activeHeadcountTier !== bracket.tier) {
      activeHeadcountTier = bracket.tier;
      if (!isOperationalProfileDirty) applyOperationalDefaults();
    }
    headcountStops.parentElement.style.setProperty("--headcount-progress", `${index / (employeeBrackets.length - 1) * 100}%`);
    employeeCount.dataset.bracket = bracket.id;
    employeeCount.dataset.selected = "";
    employeeCount.setAttribute("aria-valuetext", [tier.name, bracket.label, bracket.subtitle].filter(Boolean).map(translated).join(", "));
    get("[data-headcount-value]").textContent = translated(bracket.label);
    get("[data-headcount-tier]").textContent = translated(tier.name);
    get("[data-headcount-description]").textContent = translated(tier.description);
    const subtitle = get("[data-headcount-subtitle]");
    subtitle.hidden = !bracket.subtitle;
    subtitle.textContent = bracket.subtitle ? translated(bracket.subtitle) : "";
    stopButtons.forEach((button, stop) => {
      button.setAttribute("aria-label", translated(employeeBrackets[stop].label));
      button.setAttribute("aria-pressed", String(stop === index));
      button.toggleAttribute("data-passed", stop <= index);
    });
  }
  employeeCount.addEventListener("input", () => {
    employeeCountConfirmed = true;
    renderEmployeeCount();
  });
  employeeCount.addEventListener("click", () => {
    employeeCountConfirmed = true;
    queueProfileSave();
  });
  operationalOptions.forEach(option => option.addEventListener("change", () => {
    isOperationalProfileDirty = true;
    operationalProfileConfirmed = true;
    resetProfile.hidden = false;
  }));
  resetProfile.addEventListener("click", () => {
    applyOperationalDefaults();
    operationalProfileConfirmed = true;
    queueProfileSave();
    employeeCount.focus();
  });

  function showCompanyDescriptionError(show) {
    companyDescriptionError.hidden = !show;
    if (show) {
      companyDescription.setAttribute("aria-invalid", "true");
      companyDescription.setAttribute("aria-describedby", companyDescriptionError.id);
    } else {
      companyDescription.removeAttribute("aria-invalid");
      companyDescription.removeAttribute("aria-describedby");
    }
  }
  companyDescription.addEventListener("input", () => {
    if (value("description")) showCompanyDescriptionError(false);
  });

  function setCompanyAccordionItem(item) {
    all(".company-accordion-trigger").forEach(trigger => {
      const expanded = trigger === item;
      trigger.setAttribute("aria-expanded", String(expanded));
      get("#" + trigger.getAttribute("aria-controls")).hidden = !expanded;
    });
  }

  function setupCompanyAccordion() {
    const sections = [
      get("#company-locations-title").closest(".panel"),
      get("#company-details-title").closest(".panel")
    ];
    const accordion = document.createElement("div");
    accordion.className = "company-accordion";
    sections[0].before(accordion);
    const triggers = sections.map(section => {
      const heading = section.querySelector("h2");
      const description = section.querySelector(".intro > .sub");
      const fields = section.querySelector(".fields");
      const trigger = document.createElement("button");
      const content = document.createElement("div");
      trigger.type = "button";
      trigger.className = "company-accordion-trigger";
      trigger.id = heading.id + "-trigger";
      content.id = heading.id + "-content";
      content.className = "company-accordion-content";
      content.setAttribute("role", "region");
      content.setAttribute("aria-labelledby", trigger.id);
      trigger.setAttribute("aria-controls", content.id);
      trigger.append(...heading.childNodes);
      heading.append(trigger);
      if (description) content.append(description);
      content.append(fields);
      section.append(content);
      accordion.append(section);
      trigger.addEventListener("click", () => {
        setCompanyAccordionItem(trigger.getAttribute("aria-expanded") === "true" ? null : trigger);
      });
      return trigger;
    });
    triggers.forEach((trigger, index) => {
      trigger.addEventListener("keydown", event => {
        const destinations = {
          ArrowUp: (index + triggers.length - 1) % triggers.length,
          ArrowDown: (index + 1) % triggers.length,
          Home: 0,
          End: triggers.length - 1
        };
        if (event.key in destinations) {
          event.preventDefault();
          triggers[destinations[event.key]].focus();
        }
      });
    });
    setCompanyAccordionItem(triggers[0]);
  }

  function reportCompanyValidity() {
    const missingDescription = !value("description");
    showCompanyDescriptionError(missingDescription);
    if (missingDescription) {
      companyDescription.focus();
      return false;
    }
    if (!companyFoundedYear.validity.valid && root.classList.contains("company-spacing-test")) {
      setCompanyAccordionItem(get("#company-details-title-trigger"));
    }
    return companyFoundedYear.reportValidity();
  }

  get("[data-assistant]").addEventListener("submit", event => {
    event.preventDefault();
    const answers = new FormData(event.currentTarget);
    field("name").value = answers.get("business");
    field("description").value = answers.get("message");
    showCompanyDescriptionError(false);
    setupEntry = "assistant";
    show("company");
  });
  const subIndustries = {
    "Retail & e-commerce": ["Fashion & accessories", "Beauty & personal care", "Home & lifestyle", "Electronics & appliances", "Grocery & specialty retail", "Online marketplaces"],
    "Food & hospitality": ["Restaurants & cafés", "Food & beverage production", "Catering & events", "Hotels & accommodation", "Travel & tourism"],
    "Professional services": ["Consulting & advisory", "Legal services", "Accounting & tax", "Financial services", "Recruitment & staffing", "Business support services"],
    "Technology": ["Software & SaaS", "IT services & cybersecurity", "AI & data services", "Hardware & electronics", "Telecommunications"],
    "Health & wellness": ["Healthcare & clinics", "Dental & optical care", "Mental health", "Fitness & sports", "Wellness & nutrition", "Pharmacy & medical products"],
    "Education": ["Schools & universities", "Tutoring & test preparation", "Online learning", "Vocational & professional training", "Educational products & services"],
    "Real estate": ["Residential real estate", "Commercial real estate", "Property management", "Construction & development", "Architecture & interior design"],
    "Manufacturing": ["Consumer goods", "Industrial equipment", "Automotive & transportation", "Textiles & apparel", "Materials & packaging", "Electronics manufacturing"],
    "Creative & media": ["Advertising & marketing", "Design & branding", "Photography & video", "Publishing & journalism", "Entertainment & music", "Arts & culture"],
    "Nonprofit": ["Charities & foundations", "Community development", "Environmental & conservation", "Advocacy & social services", "Research & education"],
    "Other": [],
  };
  const industrySelect = field("industry");
  const subIndustrySelect = field("sub-industry");

  function renderOtherSubIndustry() {
    get("[data-other-sub-industry]").hidden = subIndustrySelect.value !== "Other";
  }

  function renderSubIndustries(reset = false) {
    const industry = industrySelect.value;
    const previous = reset ? "" : subIndustrySelect.value;
    const choices = industry ? [...(subIndustries[industry] || []), "Other"] : [];
    const placeholder = industry ? "Choose a sub-industry" : "Choose an industry first";
    subIndustrySelect.replaceChildren(
      new Option(translated(placeholder), ""),
      ...choices.map(choice => new Option(translated(choice), choice))
    );
    subIndustrySelect.disabled = !industry;
    subIndustrySelect.value = choices.includes(previous) ? previous : "";
    get("[data-other-industry]").hidden = industry !== "Other";
    if (reset) field("sub-industry-other").value = "";
    renderOtherSubIndustry();
  }
  industrySelect.addEventListener("change", () => renderSubIndustries(true));
  subIndustrySelect.addEventListener("change", renderOtherSubIndustry);
  ["audience", "goal"].forEach(name => {
    const otherLabel = field(name + "-other").closest("label");
    const updateOtherField = () => { otherLabel.hidden = value(name) !== "Other"; };
    field(name).addEventListener("change", () => {
      updateOtherField();
      renderMarketingChoices();
      renderMarketingSample();
    });
    field(name + "-other").addEventListener("input", renderMarketingSample);
    updateOtherField();
  });

  function mediaChoiceAnswer(name) {
    const group = get(`[data-media-choices="${name}"]`);
    const otherText = group.querySelector("[data-media-other] input").value.trim();
    return Array.from(group.querySelectorAll('input[type="checkbox"]:checked'), option =>
      option.value === "other" ? otherText : option.nextElementSibling.textContent
    ).filter(Boolean).join(", ");
  }

  all("[data-media-choices]").forEach(group => {
    const other = group.querySelector('input[value="other"]');
    const field = group.querySelector("[data-media-other]");
    const updateOther = () => { field.hidden = !other.checked; };
    other.addEventListener("change", updateOther);
    updateOther();
  });

  const serviceModels = all("[data-service-model]");
  function renderServiceDetails() {
    all("[data-service-detail]").forEach(detail => {
      detail.hidden = !get(`[data-service-model][value="${detail.dataset.serviceDetail}"]`).checked;
    });
  }
  serviceModels.forEach(option => option.addEventListener("change", renderServiceDetails));

  const registrationPassword = get("#preview-password");
  const registrationConfirmation = get("#preview-password-confirmation");
  const registrationForm = get("#preview-registration");
  const registrationInputs = Array.from(registrationForm.querySelectorAll("input"));
  const registrationTouched = new Set();

  function renderRegistrationErrors() {
    registrationInputs.forEach(input => {
      const error = get("#" + input.id + "-error");
      const invalid = registrationTouched.has(input) && !input.validity.valid;
      let message = "";
      if (invalid) {
        if (input.validity.valueMissing) {
          message = input.type === "checkbox"
            ? ui("Accept the Terms of Service and Privacy Policy to continue.", "Acepta los Términos del servicio y el Aviso de privacidad para continuar.")
            : ui("Complete this field.", "Completa este campo.");
        } else if (input.validity.typeMismatch) {
          message = ui("Enter a valid email address.", "Ingresa un correo electrónico válido.");
        } else if (input === registrationPassword && input.validity.customError) {
          message = ui("Password does not meet the requirements.", "La contraseña no cumple los requisitos.");
        } else message = input.validationMessage;
      }
      if (invalid) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
      error.textContent = message;
      error.hidden = !message;
    });
  }

  function validateRegistrationPasswords() {
    const password = registrationPassword.value;
    const meetsRequirements = /\p{Lu}/u.test(password) && /\p{Ll}/u.test(password) &&
      /\p{Nd}/u.test(password) && /[\p{P}\p{S}]/u.test(password);
    const requirements = translated("Use at least one uppercase letter, lowercase letter, number, and special character.");
    const mismatch = translated("Passwords do not match.");
    registrationPassword.setCustomValidity(password && !meetsRequirements ? requirements : "");
    registrationConfirmation.setCustomValidity(
      registrationConfirmation.value && registrationConfirmation.value !== password ? mismatch : ""
    );
    renderRegistrationErrors();
  }
  registrationPassword.addEventListener("input", validateRegistrationPasswords);
  registrationConfirmation.addEventListener("input", validateRegistrationPasswords);
  registrationForm.addEventListener("focusout", event => {
    if (!registrationInputs.includes(event.target)) return;
    registrationTouched.add(event.target);
    renderRegistrationErrors();
  });
  registrationForm.addEventListener("invalid", event => {
    registrationTouched.add(event.target);
    renderRegistrationErrors();
  }, true);
  registrationForm.addEventListener("input", renderRegistrationErrors);
  registrationForm.addEventListener("reset", () => {
    registrationTouched.clear();
    renderRegistrationErrors();
  });
  registrationForm.addEventListener("submit", event => {
    event.preventDefault();
    validateRegistrationPasswords();
    if (!event.currentTarget.reportValidity()) return;
    event.currentTarget.reset();
    validateRegistrationPasswords();
    registrationComplete = true;
    if (selectedPlan) {
      accountComplete = plan === "starter";
      show(plan === "starter" ? "start" : "payment");
    } else show("plans");
  });

  const paymentForm = get("#preview-payment");
  const paymentField = key => paymentForm.querySelector(`[data-payment-field="${key}"]`);
  const paymentInputs = Array.from(paymentForm.querySelectorAll("input"));
  const paymentTouched = new Set();
  const paymentErrors = new Map();
  paymentInputs.forEach(input => {
    const error = document.createElement("small");
    error.className = "registration-error";
    error.id = "preview-payment-" + (input.dataset.paymentField || "consent") + "-error";
    error.hidden = true;
    const label = input.closest("label");
    if (input.type === "checkbox") label.after(error);
    else label.append(error);
    input.setAttribute("aria-describedby", error.id);
    paymentErrors.set(input, error);
  });

  function renderPaymentErrors() {
    paymentInputs.forEach(input => {
      const error = paymentErrors.get(input);
      const invalid = paymentTouched.has(input) && !input.validity.valid;
      let message = "";
      if (invalid) {
        if (input.validity.valueMissing) {
          message = input.type === "checkbox"
            ? ui("Authorize the recurring charges to continue.", "Autoriza los cargos recurrentes para continuar.")
            : ui("Complete this field.", "Completa este campo.");
        } else message = input.validationMessage;
        input.setAttribute("aria-invalid", "true");
      } else input.removeAttribute("aria-invalid");
      error.textContent = message;
      error.hidden = !message;
    });
  }

  function passesCardChecksum(digits) {
    let sum = 0;
    for (let index = digits.length - 1; index >= 0; index--) {
      let digit = Number(digits[index]);
      if ((digits.length - index) % 2 === 0) {
        digit *= 2;
        if (digit > 9) digit -= 9;
      }
      sum += digit;
    }
    return sum % 10 === 0;
  }

  function expirationError(expiration) {
    const parts = /^(0[1-9]|1[0-2])\s*\/?\s*(\d{2}|\d{4})$/.exec(expiration);
    if (!parts) return "Enter a valid expiration date (MM/YY).";
    const month = Number(parts[1]);
    const year = Number(parts[2]) + (parts[2].length === 2 ? 2000 : 0);
    const now = new Date();
    if (year * 12 + month < now.getFullYear() * 12 + now.getMonth() + 1) {
      return "The card has expired.";
    }
    return "";
  }

  function validatePayment() {
    const holder = paymentField("holder");
    const number = paymentField("number");
    const expiry = paymentField("expiry");
    const cvv = paymentField("cvv");
    const postal = paymentField("postal");
    const formattedNumber = number.value.trim();
    const digits = formattedNumber.replace(/[ -]/g, "");
    const validNumber = /^\d+(?:[ -]\d+)*$/.test(formattedNumber) && /^\d{13,19}$/.test(digits) &&
      !/^(\d)\1+$/.test(digits) && passesCardChecksum(digits);
    const americanExpress = validNumber && /^3[47]\d{13}$/.test(digits);
    const visa = validNumber && digits.startsWith("4");
    const cvvDigits = cvv.value.trim();
    const validCvv = /^\d{3,4}$/.test(cvvDigits) &&
      (!americanExpress || cvvDigits.length === 4) && (!visa || cvvDigits.length === 3);
    const cvvError = americanExpress ? "Enter a 4-digit security code."
      : visa ? "Enter a 3-digit security code." : "Enter a 3- or 4-digit security code.";
    const code = postal.value.trim();
    const validPostal = /^[\p{L}\p{N}]+(?:[ -][\p{L}\p{N}]+)*$/u.test(code) &&
      /^[\p{L}\p{N}]{2,10}$/u.test(code.replace(/[ -]/g, ""));
    const errors = [
      [holder, holder.value.trim() ? "" : "Enter the cardholder name."],
      [number, validNumber ? "" : "Enter a valid card number."],
      [expiry, expirationError(expiry.value.trim())],
      [cvv, validCvv ? "" : cvvError],
      [postal, validPostal ? "" : "Enter a valid postal code using 2 to 10 letters or numbers."],
    ];
    errors.forEach(([input, error]) => {
      input.setCustomValidity(input.value && error ? translated(error) : "");
    });
    renderPaymentErrors();
  }

  function resetPayment() {
    paymentForm.reset();
    validatePayment();
  }

  paymentForm.addEventListener("input", validatePayment);
  paymentForm.addEventListener("focusout", event => {
    if (!paymentInputs.includes(event.target)) return;
    paymentTouched.add(event.target);
    renderPaymentErrors();
  });
  paymentForm.addEventListener("invalid", event => {
    paymentTouched.add(event.target);
    renderPaymentErrors();
  }, true);
  paymentForm.addEventListener("reset", () => {
    paymentTouched.clear();
    renderPaymentErrors();
  });

  paymentForm.addEventListener("submit", event => {
    event.preventDefault();
    validatePayment();
    if (!event.currentTarget.reportValidity()) return;
    resetPayment();
    accountComplete = true;
    show("start");
  });

  root.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    const { go, plan: chosen, billing: interval, next, edit, locale: nextLocale } = button.dataset;
    if (nextLocale) {
      locale = nextLocale;
      applyLocale();
      window.openai?.setWidgetState?.({ privateContent: { locale } })?.catch(() => {});
      queueProfileSave();
    } else if (interval) {
      billing = interval;
      renderPlanPrices();
      queueProfileSave();
    } else if (chosen) {
      plan = chosen;
      selectedPlan = true;
      if (!registrationComplete) show("account");
      else {
        accountComplete = plan === "starter";
        show(plan === "starter" ? "start" : "payment");
      }
    } else if (go) {
      if (returnToReview && button.closest("[data-step]")) {
        returnToReview = false;
        show("review");
        return;
      }
      if (button.closest("[data-screen='start']")) {
        if (go === "company") {
          setupEntry = "start";
          setupPath = "manual";
        } else if (go === "social") setupPath = "import";
      }
      returnToReview = false;
      if (currentPage === "review" && go === "media" && setupPath === "import") show("social");
      else if (currentPage === "payment" && go === "account") show("plans");
      else if (currentPage === "account" && go === "plans" && !registrationComplete && !selectedPlan) show("account");
      else show(go);
    } else if (next) {
      if (button.closest('[data-step="company"]')) {
        if (!reportCompanyValidity()) return;
        const details = get("#company-details-title-trigger");
        if (!details || details.getAttribute("aria-expanded") === "true") {
          employeeCountConfirmed = true;
          operationalProfileConfirmed = true;
        }
      }
      if (button.closest('[data-step="brand"]')) {
        brandPaletteConfirmed = true;
        brandTypographyConfirmed = true;
      }
      const destination = returnToReview ? "review" : next;
      returnToReview = false;
      show(destination);
    } else if (edit) {
      returnToReview = true;
      show(edit);
    } else if (button.dataset.channelToggle) {
      const connection = channelConnections[button.dataset.channelToggle];
      connection.connected = !connection.connected;
      renderChannelConnections();
      queueProfileSave();
    } else if (button.hasAttribute("data-import")) {
      importBrandDetails();
    } else if (button.hasAttribute("data-skip-sources")) {
      setupEntry = "social";
      setupPath = "manual";
      show("company");
    } else if (button.hasAttribute("data-finish")) {
      get("[data-required]").hidden = Boolean(value("name"));
      if (!value("name")) return;
      if (!value("description") || !companyFoundedYear.validity.valid) {
        returnToReview = true;
        show("company");
        reportCompanyValidity();
        return;
      }
      finished = true;
      show("workspace");
    }
  });
  // Development-only reset. Reloading starts a new in-memory onboarding session.
  if (developmentPreview) {
    const trigger = get("[data-preview-reset]");
    const dialog = get("[data-preview-reset-dialog]");
    trigger.hidden = false;
    trigger.addEventListener("click", () => {
      dialog.returnValue = "";
      dialog.showModal();
    });
    dialog.addEventListener("close", async () => {
      if (dialog.returnValue !== "reset") return;
      trigger.disabled = true;
      try {
        await catalogReady;
        await catalogWrites;
        if (catalogDatabase) {
          await catalogTransaction("readwrite", (store, previous) => {
            store.put({ revision: (previous?.revision ?? 0) + 1, offerings: [], paused: [], removed: null }, "state");
          });
        } else if (catalogStatus) {
          throw new Error("Catalog database unavailable");
        }
      } catch {
        window.alert(translated("Could not clear the saved catalog. Try again."));
        trigger.disabled = false;
        return;
      }
      if (profileDatabase) {
        await profileWrites;
        await new Promise(resolve => {
          const transaction = profileDatabase.transaction("draft", "readwrite");
          transaction.objectStore("draft").delete(profileRecord);
          transaction.oncomplete = transaction.onabort = transaction.onerror = resolve;
        });
      }
      window.scrollTo(0, 0);
      window.location.reload();
    });
  }
  window.addEventListener("openai:set_globals", event => {
    const state = event.detail?.globals?.widgetState?.privateContent;
    if (state?.locale === "en" || state?.locale === "es") {
      locale = state.locale;
      applyLocale();
    }
  });
  // Profile drafts are isolated from the existing catalog schema and store.
  // Account passwords and payment details remain transient.
  const profileControls = all("input,select,textarea").filter(control =>
    control.closest("[data-screen='setup'],[data-screen='social'],[data-screen='assistant']") &&
    !control.closest("[data-step='products'],[data-preview-reset-dialog]"));
  const profileStatus = get("[data-onboarding-status]");
  function setProfileStatus(english, spanish = english) {
    profileMessage = [english, spanish];
    profileStatus.textContent = ui(english, spanish);
  }
  const profileRecord = "profile";
  const profileVersion = 1;

  function profileSnapshot() {
    return {
      version: profileVersion,
      page: currentPage === "resume" ? resumePage : currentPage === "importing" ? "social" : currentPage,
      locale, theme: root.dataset.theme, plan, billing, registrationComplete, selectedPlan,
      accountComplete, setupComplete, setupPath, setupEntry, returnToReview,
      highestAccount, highestManual, finished,
      brandQuestionIndex: brandGuide.index, marketingQuestionIndex: marketingGuide.index,
      website: {
        import: importWebsite.saved, channels: channelWebsite.saved,
        importOpen: !get("#website-editor").hidden, channelsOpen: !get("#setup-website-editor").hidden
      },
      channelConnections: Object.fromEntries(Object.entries(channelConnections).map(([key, value]) => [key, value.connected])),
      editedColors: companyColors.map(color => editedColors.has(color)),
      editedFonts: companyFonts.map(font => editedFonts.has(font)),
      brandPaletteConfirmed, brandTypographyConfirmed,
      operationalDirty: isOperationalProfileDirty,
      employeeCountConfirmed, operationalProfileConfirmed,
      controls: profileControls.map(control => ({
        value: control.type === "file" ? null : control.value,
        checked: control.checked,
        assessed: control.hasAttribute("data-assessed"),
        files: control.type === "file" ? Array.from(control.files) : undefined,
      }))
    };
  }

  function queueProfileSave() {
    if (!profileReady || !profileDatabase) return Promise.resolve(false);
    const snapshot = profileSnapshot();
    profileWrites = profileWrites.catch(() => false).then(() => new Promise(resolve => {
      const transaction = profileDatabase.transaction("draft", "readwrite");
      const store = transaction.objectStore("draft");
      let saved = false;
      const read = store.get(profileRecord);
      read.onsuccess = () => {
        const revision = read.result?.revision ?? 0;
        if (revision !== profileRevision) {
          setProfileStatus("Progress changed in another tab. Keep this tab open to preserve your edits.", "El progreso cambió en otra pestaña. Mantén esta pestaña abierta para conservar tus cambios.");
          return;
        }
        store.put({ ...snapshot, revision: revision + 1 }, profileRecord);
        saved = true;
      };
      transaction.oncomplete = () => {
        if (saved) profileRevision += 1;
        resolve(saved);
      };
      transaction.onabort = transaction.onerror = () => {
        setProfileStatus("Progress could not be saved. Keep this tab open.", "No se pudo guardar el progreso. Mantén esta pestaña abierta.");
        resolve(false);
      };
    }));
    return profileWrites;
  }

  async function openProfileDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open("goodmarketing-onboarding-profile-preview", profileVersion);
      request.onupgradeneeded = () => request.result.createObjectStore("draft");
      request.onsuccess = () => resolve(request.result);
      request.onerror = request.onblocked = () => reject(request.error || new Error("Profile storage unavailable"));
    });
  }

  function restoreProfileRecord() {
    return new Promise((resolve, reject) => {
      const transaction = profileDatabase.transaction("draft", "readonly");
      const request = transaction.objectStore("draft").get(profileRecord);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  function restoreProfile(profile) {
    if (!profile || profile.version !== profileVersion || profile.controls.length !== profileControls.length) return false;
    locale = profile.locale === "es" ? "es" : "en";
    root.dataset.theme = profile.theme === "light" ? "light" : "dark";
    plan = profile.plan;
    billing = profile.billing;
    registrationComplete = profile.registrationComplete;
    selectedPlan = profile.selectedPlan;
    accountComplete = profile.accountComplete;
    setupComplete = profile.setupComplete;
    setupPath = profile.setupPath;
    setupEntry = profile.setupEntry;
    returnToReview = profile.returnToReview;
    highestAccount = profile.highestAccount;
    highestManual = profile.highestManual;
    finished = profile.finished;
    for (const [guide, index] of [[brandGuide, profile.brandQuestionIndex], [marketingGuide, profile.marketingQuestionIndex]]) {
      if (Number.isInteger(index) && index >= 0 && index < guide.questions.length) guide.index = index;
    }
    importWebsite.setSaved(profile.website.import);
    channelWebsite.setSaved(profile.website.channels);
    for (const key of Object.keys(channelConnections)) channelConnections[key].connected = profile.channelConnections[key];
    // The industry change handler builds the dependent options before restoring the selected sub-industry.
    const setControl = (control, record) => {
      if (control.type === "file") {
        const transfer = new DataTransfer();
        for (const file of record.files || []) transfer.items.add(file);
        control.files = transfer.files;
        if (control.files.length) control.dispatchEvent(new Event("change", { bubbles: true }));
        return;
      }
      if (control.type === "checkbox" || control.type === "radio") control.checked = record.checked;
      else control.value = record.value;
      if (control.hasAttribute("data-personality-scale")) {
        if (record.assessed) control.dataset.assessed = "true";
        else delete control.dataset.assessed;
      }
      if (control === industrySelect) renderSubIndustries();
    };
    profileControls.forEach((control, index) => setControl(control, profile.controls[index]));
    get("#website-editor").hidden = !profile.website.importOpen;
    get("#setup-website-editor").hidden = !profile.website.channelsOpen;
    // Render derived state without overwriting manual values, palette edits or assessment markers.
    activeHeadcountTier = employeeBrackets[employeeCount.valueAsNumber].tier;
    isOperationalProfileDirty = profile.operationalDirty;
    employeeCountConfirmed = profile.employeeCountConfirmed ?? employeeCount.value !== employeeCount.defaultValue;
    operationalProfileConfirmed = profile.operationalProfileConfirmed ?? Boolean(profile.operationalDirty);
    companyColors.forEach((color, index) => {
      if (profile.editedColors[index]) editedColors.add(color);
    });
    companyFonts.forEach((font, index) => {
      if (profile.editedFonts?.[index] ?? font.selectedIndex > 0) editedFonts.add(font);
    });
    brandPaletteConfirmed = Boolean(profile.brandPaletteConfirmed);
    brandTypographyConfirmed = Boolean(profile.brandTypographyConfirmed);
    all("[data-media-choices] input[value='other']").forEach(input => input.dispatchEvent(new Event("change")));
    for (const name of ["audience","goal"]) field(name).dispatchEvent(new Event("change"));
    brandAppColors.dispatchEvent(new Event("change"));
    renderCompanyFonts();
    if (companyLogo.files[0]) renderCompanyPreviewColors();
    else usePageBrandPalette();
    renderOtherSubIndustry();
    renderServiceDetails();
    showCompanyDescriptionError(false);
    applyLocale();
    show(profile.page === "importing" ? "social" : profile.page);
    return true;
  }

  async function saveAndExit() {
    if (currentPage === "resume") {
      show(resumePage);
      return;
    }
    if (currentPage === "importing") {
      setProfileStatus("Please wait for import to finish.", "Espera a que termine la importación.");
      return;
    }
    resumePage = currentPage;
    const button = get("[data-save-exit]");
    button.disabled = true;
    setProfileStatus("Saving progress…", "Guardando progreso…");
    await catalogReady;
    await catalogWrites;
    const profileSaved = await queueProfileSave();
    button.disabled = false;
    if (!profileSaved || (catalogStatus && catalogStatus !== "Catalog and drafts saved on this browser.")) {
      setProfileStatus("Could not save all progress. Keep this tab open and try again.", "No se pudo guardar todo el progreso. Mantén esta pestaña abierta e inténtalo de nuevo.");
      return;
    }
    setProfileStatus("");
    show("resume");
  }
  get("[data-save-exit]").addEventListener("click", saveAndExit);
  get("[data-resume]").addEventListener("click", () => show(resumePage));
  root.addEventListener("change", event => {
    if (event.target.matches("input,select,textarea") && !event.target.closest("[data-screen='account'],[data-screen='payment']")) queueProfileSave();
  });
  usePageBrandPalette();
  renderCompanyFonts();
  applyLocale();
  const catalogReady = restoreCatalog();
  const previewParams = new URLSearchParams(location.search);
  if (previewParams.get("style") === "original") root.classList.remove("company-spacing-test");
  else setupCompanyAccordion();
  const previewPage = previewParams.get("page");
  const preselected = previewParams.get("plan");
  if (["starter","creator","marketing-plus"].includes(preselected)) {
    plan = preselected;
    selectedPlan = true;
  }
  if (previewPage && ["plans","account","brand","products","company","marketing","channels","media","review","payment","start","social"].includes(previewPage)) {
    if (manualSteps.includes(previewPage)) setupPath = "manual";
    show(previewPage);
  } else show("account");
  (async () => {
    root.inert = true;
    try {
      profileDatabase = await openProfileDatabase();
      const previousProfile = await restoreProfileRecord();
      profileRevision = previousProfile?.revision ?? 0;
      await catalogReady;
      if (previousProfile && !previewPage && !preselected && !restoreProfile(previousProfile)) {
        setProfileStatus("Existing draft could not be restored. Your saved data is preserved.", "No se pudo restaurar el borrador. Tus datos guardados se conservan.");
        return;
      }
      // An explicit preview deep link may inspect the UI without replacing the saved draft.
      if (previousProfile && (previewPage || preselected)) {
        setProfileStatus("A saved draft exists. Open the preview without a page or plan parameter to resume it.", "Hay un borrador guardado. Abre la vista previa sin parámetros para continuarlo.");
        return;
      }
      profileReady = true;
    } catch {
      setProfileStatus("Draft storage unavailable. Keep this tab open to preserve your progress.", "El almacenamiento no está disponible. Mantén esta pestaña abierta para conservar tu progreso.");
    } finally {
      root.inert = false;
    }
  })();
  document.activeElement.blur();
  window.scrollTo(0, 0);
})();
