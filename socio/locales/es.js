/* socio. — contenido para España (es-ES).
   Para lanzar en otro país, copia este archivo (p. ej. mx.js), cambia
   ciudades, moneda y expresiones, y ábrelo con ?pais=mx. */
window.SOCIO_LOCALE = {
  country: "es",
  countryName: "España",
  lang: "es-ES",
  currency: "€",
  brand: "socio.",

  // ---------- textos de interfaz ----------
  ui: {
    eyebrow: "para gente que construye",
    tagline: "el club privado de emprendedores de españa",
    started: "personas ya lo han hecho",
    members: (n, c) => `${n} miembros · ${c} ciudades`,
    title: "¿qué tipo de emprendedor eres?",
    sub: "diez preguntas rápidas. descubre tu tipo y qué necesitas para sacar lo mejor de ti. minuto y medio.",
    why: "¿por qué estas preguntas? cuanto mejor entendamos cómo funcionas, mejor encontramos a tu socio ideal.",
    start: "descubrir mi tipo",
    signin: "¿ya tienes perfil?",
    signinLink: "entrar",
    privacy: "privacidad",
    terms: "términos",
    question: "pregunta",
    of: "de",
    deep: "extra",
    pickOne: "elige la que más se parezca a ti.",
    pickAny: "elige una.",
    back: "atrás",
    next: "siguiente",
    finish: "ver mi tipo",
    whyLink: "¿para qué es esto?",
    whyTitle: "¿para qué es esto?",
    whyBody: "el test nos ayuda a encontrar gente con la que de verdad encajes: socios, clientes y amigos con tu mismo nivel de ambición.",
    whyOk: "entendido",
    whySkip: "saltar el test",
    bridgeEyebrow: "primera parte hecha",
    bridgeTitle: "¿quieres un match más afinado?",
    bridgeBody: "cinco preguntas más sobre cómo funciona tu cabeza: instinto o datos, imaginación o estructura, valiente o constante. unos 45 segundos. es lo que nos permite presentarte a gente con la que vas a conectar de verdad.",
    bridgeYes: "sí, quiero ir más a fondo",
    bridgeNo: "saltar y ver mi tipo",
    cityEyebrow: "una más",
    cityTitle: "¿dónde vives?",
    cityBody: "solo tu ciudad, nunca tu dirección. pone tu punto en el mapa, de forma anónima, y nos sirve para presentarte a gente cerca de ti.",
    cityPlaceholder: "busca tu ciudad: madrid, valencia, málaga…",
    cityNone: "todavía no tenemos esa ciudad. elige la más cercana.",
    cityChange: "cambiar",
    citySkip: "prefiero no decirlo",
    emailTitle: "tu tipo está listo.",
    emailSub: "¿a dónde te lo mandamos?",
    name: "nombre",
    email: "email",
    consent: "envíame mi resultado. acepto que socio. me escriba por email sobre la membresía. puedo darme de baja cuando quiera.",
    show: "ver mi resultado",
    wait: "un momento…",
    errName: "pon tu nombre.",
    errEmail: "ese email no parece válido.",
    errConsent: "marca la casilla para que podamos enviarte el resultado.",
    errServer: "no hemos podido guardarlo. inténtalo de nuevo en un minuto.",
    skipTitle: "vamos a ello.",
    skipBody: "sin test. elegirás tu tipo al crear tu perfil.",
    skipCta: "crear mi perfil",
    storyType: "tu tipo",
    storyCity: "tu ciudad",
    storyCityMany: (c) => `emprendedores de ${c} ya están en socio.`,
    storyCityFew: (c) => `todavía puedes ser de los primeros en ${c}. los primeros de cada ciudad marcan el tono.`,
    storyLike: "gente como tú",
    storyLikePct: (total, name) => `de las ${total} personas que lo han hecho son ${name}.`,
    storyPair: (name) => `tu socio ideal es ${name}.`,
    storyPairWhy: "el tipo que mejor encaja contigo.",
    storyEndEyebrow: "tu resultado está listo",
    storyEnd: "ahora encuentra\na tu gente.",
    storyEndBody: "únete gratis y te presentaremos a emprendedores como tú. tu tipo ya está guardado.",
    storySee: "ver mi resultado →",
    storyShare: "compartir en stories",
    skip: "saltar",
    resultEyebrow: "tu tipo",
    cta: "crear mi perfil gratis",
    ctaSent: "revisa tu email: te hemos enviado el enlace para sentarte en tu primera mesa.",
    ctaDev: "modo desarrollo (no hay email configurado): abre tu enlace aquí",
    share: "compártelo en stories",
    storyTitle: "tu historia",
    needsTitle: "lo que necesitas",
    blindTitle: "tu punto ciego",
    mindTitle: "cómo funciona tu cabeza",
    pairTitle: "tu socio ideal",
    retake: "repetir el test",
    inApp: "ábrelo en el navegador para la experiencia completa.",
    inAppHow: (ios) => `toca ${ios ? "los ••• arriba a la derecha" : "el menú de arriba a la derecha"} y luego "abrir en el navegador".`,
    shareText: "¿qué tipo de emprendedor eres?",
    cardEyebrow: "mi tipo",
    cardFind: "descubre el tuyo:"
  },

  // ---------- red: qué busca cada miembro ----------
  // match: claves con las que encaja (p. ej. quien busca inversión encaja con quien invierte)
  goals: [
    { key: "socio", label: "un socio para un proyecto", match: ["socio"] },
    { key: "clientes", label: "clientes o colaboraciones", match: ["clientes", "proveedor"] },
    { key: "proveedor", label: "ofrecer mis servicios", match: ["clientes"] },
    { key: "inversion", label: "inversión", match: ["invertir"] },
    { key: "invertir", label: "invertir en proyectos", match: ["inversion"] },
    { key: "mentor", label: "un mentor", match: ["mentorear"] },
    { key: "mentorear", label: "ayudar a gente que empieza", match: ["mentor"] },
    { key: "amigos", label: "amigos que emprenden", match: ["amigos"] }
  ],

  // ---------- red: aficiones (fuera del trabajo) ----------
  // las claves no cambian entre países; las etiquetas sí. Mínimo 3, máximo 12 por persona.
  interests: [
    { title: "deporte que practicas", items: [
      ["padel", "pádel"], ["futbol", "fútbol"], ["running", "running"], ["gimnasio", "gimnasio"], ["ciclismo", "bici"],
      ["surf", "surf"], ["nieve", "esquí o snow"], ["golf", "golf"], ["tenis", "tenis"], ["escalada", "escalada"],
      ["lucha", "boxeo o artes marciales"], ["crossfit", "crossfit"], ["yoga", "yoga"], ["natacion", "natación"],
      ["triatlon", "triatlón"], ["montana", "montaña"], ["vela", "vela"]
    ] },
    { title: "deporte que sigues", items: [
      ["verfutbol", "fútbol en la tele"], ["f1", "fórmula 1"], ["motogp", "motogp"], ["baloncesto", "baloncesto"], ["vertenis", "tenis en la tele"]
    ] },
    { title: "planes", items: [
      ["vino", "vino"], ["comer", "comer bien"], ["cocinar", "cocinar"], ["viajar", "viajar"], ["conciertos", "conciertos y festivales"],
      ["cafe", "café de especialidad"], ["cine", "cine"], ["series", "series"], ["leer", "leer"], ["podcasts", "podcasts"],
      ["arte", "arte y museos"], ["foto", "fotografía"], ["moda", "moda"], ["coches", "coches"], ["motos", "motos"],
      ["videojuegos", "videojuegos"], ["ajedrez", "ajedrez"], ["perros", "perros"]
    ] },
    { title: "hábitos", items: [
      ["madrugar", "madrugar"], ["frio", "sauna y agua fría"], ["meditar", "meditar"], ["comersano", "comer sano"],
      ["sinalcohol", "no beber"], ["diario", "escribir un diario"]
    ] },
    { title: "temas de los que no te cansas", items: [
      ["ia", "inteligencia artificial"], ["cripto", "cripto"], ["bolsa", "bolsa"], ["inmobiliario", "inmobiliario"],
      ["marca", "marca personal"], ["ecommerce", "ecommerce"], ["startups", "startups"], ["marketing", "marketing y redes"],
      ["ventas", "ventas"], ["diseno", "diseño"], ["programar", "programar"], ["finanzas", "finanzas personales"]
    ] }
  ],

  // ---------- red: preguntas para el perfil (estilo prompts) ----------
  prompts: [
    "lo que estoy construyendo ahora mismo",
    "el mejor consejo de negocio que me han dado",
    "mi mayor fracaso me enseñó",
    "un café conmigo merece la pena si",
    "estoy obsesionado con",
    "lo próximo que voy a lanzar",
    "lo que más me cuesta delegar",
    "busco a alguien que",
    "una opinión impopular sobre emprender",
    "mi superpoder en un negocio",
    "lo que haría con 100.000 € mañana",
    "el libro, podcast o persona que me cambió la forma de trabajar"
  ],

  // ---------- red: textos ----------
  red: {
    nav: { mesa: "la mesa", invitaciones: "invitaciones", tarjetero: "tarjetero", tarjeta: "mi tarjeta" },
    loginTitle: "tu sitio en la mesa",
    loginBody: "te mandamos un enlace a tu email. sin contraseñas.",
    loginCta: "enviarme el enlace",
    loginSent: "listo. revisa tu email y toca el enlace para entrar.",
    loginExpired: "el enlace ha caducado o ya se usó. pide otro.",
    devLink: "modo desarrollo (no hay email configurado): abre tu enlace aquí",
    noQuiz: "primero haz el test: tu tipo decide con quién te sentamos.",
    doQuiz: "hacer el test",

    // la mesa
    days: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
    months: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
    tableTitle: "la mesa de hoy",
    tableSub: (n) => n === 1 ? "una persona elegida para ti" : `${n} personas elegidas para ti`,
    tableHint: "toca un sitio para ver su tarjeta. la mesa se renueva cada mañana.",
    tableEmpty: "hoy no hay nadie nuevo que encaje contigo. mañana preparamos otra mesa.",
    tableDone: "ya has visto toda la mesa de hoy. mañana, más.",
    seatState: { open: "", invited: "invitado", passed: "otro día", connected: "en tu tarjetero", invitedYou: "te ha invitado" },
    seatedBecause: "por qué os sentamos juntos",
    compat: (n) => `${n}% encaje`,
    building: "construyendo",
    lookingFor: "busca",
    invite: "invitar",
    pass: "otro día",
    close: "cerrar",
    demo: "ejemplo",

    // invitar
    inviteTitle: (n) => `invitar a ${n}`,
    formats: { cafe: "un café", llamada: "una llamada de 20 min", comida: "comer juntos" },
    formatShort: { cafe: "café", llamada: "llamada", comida: "comida" },
    notePh: "una línea sobre por qué. p. ej. los dos tenemos agencia en málaga, ¿comparamos cómo captamos clientes?",
    noteHint: "con una nota concreta aceptan casi el doble.",
    send: "enviar invitación",
    sent: "invitación enviada",
    matched: "os habéis invitado los dos. su tarjeta ya está en tu tarjetero.",
    limit: "has llegado al límite de 5 invitaciones por hoy. vuelve mañana.",
    needProfile: "completa tu tarjeta antes de invitar a nadie.",

    // invitaciones
    invTitle: "invitaciones",
    invEmpty: "todavía ninguna. una tarjeta con respuestas concretas recibe muchas más.",
    invitesYou: (n, f) => `${n} te invita a ${f}`,
    accept: "aceptar",
    decline: "ahora no",
    sentTitle: "las que has enviado",
    pending: "esperando respuesta",
    declined: "esta vez no",

    // tarjetero
    holderTitle: "tarjetero",
    holderSub: (n) => n === 1 ? "1 tarjeta" : `${n} tarjetas`,
    holderEmpty: "aquí guardas las tarjetas de la gente con la que conectas. su contacto va por detrás.",
    flip: "dar la vuelta",
    back: "volver",
    newCard: "nueva",
    write: "escribir",
    block: "bloquear",
    blockConfirm: "¿bloquear a esta persona? no volveréis a coincidir.",
    cancel: "cancelar",
    ok: "sí",

    // mi tarjeta
    welcomeTitle: "diseña tu tarjeta",
    welcomeBody: "es lo que verá la gente en su mesa. corta, concreta y tuya.",
    photo: "foto",
    photoHint: "opcional. sale en tu tarjeta en vez de tu emblema.",
    photoErr: "no hemos podido subir esa foto. prueba con otra (jpg o png).",
    buildingLabel: "lo que estoy construyendo",
    buildingPh: "p. ej. una agencia de vídeo en málaga y un saas para restaurantes",
    prompts: "sobremesa",
    promptsHint: "hasta 3 respuestas. es lo que da pie a la conversación.",
    pickPrompt: "elige una pregunta",
    answerPh: "tu respuesta",
    addPrompt: "añadir una respuesta",
    remove: "quitar",
    changeQ: "cambiar pregunta",
    goals: "lo que buscas (hasta 3)",
    interestsTitle: "fuera del trabajo",
    interestsHint: "elige al menos 3. cuanto más concretas, mejor gente en tu mesa.",
    interestsCount: (n) => `${n} de 12`,
    interestsLabel: "fuera del trabajo",
    inCommon: (n) => `${n} en común`,
    errInterests: "elige al menos 3 cosas que te gusten fuera del trabajo.",
    basics: "lo básico",
    contactTitle: "el dorso de tu tarjeta",
    contactHint: "solo lo ve quien acepte tu invitación o a quien tú aceptes.",
    whatsapp: "whatsapp", instagram: "instagram", linkedin: "linkedin",
    visible: "sentarme en mesas de otros",
    save: "guardar",
    saved: "guardado",
    done: "listo, a la mesa",
    errBio: "cuéntanos en una frase lo que estás construyendo.",
    errGoals: "elige al menos una cosa que buscas.",
    retake: "repetir el test",
    logout: "salir",
    del: "borrar mi cuenta",
    delConfirm: "¿seguro? se borra tu tarjeta, tu foto y tu tarjetero. no se puede deshacer.",
    reasons: {
      pair: (a, b) => `${a} + ${b}: os complementáis`,
      sameType: (a) => `los dos sois ${a}`,
      city: (c) => `los dos en ${c}`,
      near: (c, km) => `en ${c}, a ${km} km`,
      industry: (i) => `mismo sector: ${i}`,
      stage: "en una etapa parecida",
      goals: (g) => `buscáis cosas que encajan: ${g}`,
      interests: (list) => "a los dos os gusta " + (list.length === 1 ? list[0] : list.slice(0, -1).join(", ") + " y " + list[list.length - 1]),
      craft: "uno pone la visión y el otro los sistemas"
    }
  },

  // ---------- resumen de rasgos (parte 2) ----------
  traits: {
    mind: ["te guías por el instinto", "te guías por los datos"],
    craft: ["piensas en imágenes e ideas", "piensas en sistemas"],
    pace: ["te mueves con constancia", "te mueves con valentía"],
    social: ["rindes mejor en profundidad que en multitudes", "la gente te carga las pilas"],
    balanced: "eres una mezcla equilibrada: puedes ir hacia un lado u otro según el momento.",
    join: (list) => list.length === 1 ? list[0] + "." : list.slice(0, -1).join(", ") + " y " + list[list.length - 1] + "."
  },

  // ---------- tipos ----------
  types: {
    sigiloso: {
      name: "el sigiloso",
      plural: "sigilosos",
      emblem: "moon",
      glaze: "trabajas en silencio y dejas que los resultados hablen por ti. mientras otros cuentan lo que van a hacer, tú ya lo has hecho.",
      tag: "construyes sin hacer ruido. te sobran contactos, te faltan cómplices.",
      story: "piensas mejor solo y prefieres entregar a aparentar. la gente confunde eso con que no necesitas a nadie. error: eres selectivo, y cuando das con tu gente, vas con todo.",
      needs: [
        "una mesa pequeña de gente a tu nivel, no un evento con 300 tarjetas",
        "espacios donde puedas escuchar primero y hablar cuando aporte",
        "presentaciones elegidas a mano, nunca forzadas"
      ],
      close: "eres introvertido, y justo por eso necesitas comunidad. la adecuada.",
      blind: "pides ayuda cuando ya lo tienes todo claro, y a veces el momento ya ha pasado.",
      pairs: "anfitrion",
      pairsWhy: "un anfitrión te abre puertas que tú nunca llamarías, y tú haces que sus presentaciones valgan la pena."
    },
    anfitrion: {
      name: "el anfitrión",
      plural: "anfitriones",
      emblem: "table",
      glaze: "conviertes una cena en una alianza y una sobremesa en un negocio. eso no se enseña en ningún máster.",
      tag: "las mesas largas te dan vida. solo necesitas mejores mesas.",
      story: "te acuerdas de los nombres, presentas a gente que tenía que conocerse y cierras tratos con el café. tu único problema: ser siempre el más ambicioso de la mesa.",
      needs: [
        "gente que vaya a tu ritmo y te lleve la contraria",
        "un listón tan alto que no tengas que tirar tú de todos",
        "una red que crezca con los años en vez de dispersarse"
      ],
      close: "eres extrovertido y necesitas comunidad. pero una que esté a tu altura.",
      blind: "a veces confundes una agenda llena con avanzar. estar ocupado no es construir.",
      pairs: "sigiloso",
      pairsWhy: "un sigiloso te mantiene enfocado y con los pies en el suelo, y tú evitas que desaparezca del mapa."
    },
    arquitecto: {
      name: "el arquitecto",
      plural: "arquitectos",
      emblem: "columns",
      glaze: "detrás de cada gran resultado hay alguien que no dejó caer ni una pelota. ese eres tú.",
      tag: "lo sostienes todo. ¿y a ti quién te sostiene?",
      story: "procesos, números, ejecución. eres la razón por la que las cosas funcionan y el último en pedir ayuda. prefieres arreglarlo en silencio antes que admitir que es demasiado.",
      needs: [
        "gente que vea el tablero entero y ponga a prueba tus decisiones",
        "un sitio donde soltar el peso aunque sea una hora",
        "personas que ya resolvieron el problema que tú estás intentando resolver"
      ],
      close: "cargas con mucho. necesitas una comunidad que cargue contigo.",
      blind: "lo arreglas todo tú, así que el negocio depende de ti más de lo que crees.",
      pairs: "pionero",
      pairsWhy: "un pionero te empuja hacia apuestas más grandes, y tú te aseguras de que salgan adelante."
    },
    pionero: {
      name: "el pionero",
      plural: "pioneros",
      emblem: "sun",
      glaze: "ves las cosas años antes de que existan. los demás acaban llegando. siempre llegan.",
      tag: "vas años por delante. necesitas gente que también lo vea.",
      story: "cuando cuentas una idea, casi todo el mundo ve el riesgo. tú buscas a los pocos que ven la oportunidad, y en tu entorno de siempre no abundan.",
      needs: [
        "gente que haga crecer tus ideas en vez de recortarlas",
        "perfiles ejecutores que conviertan la visión en algo real",
        "conversaciones que estén a tu escala"
      ],
      close: "las ideas grandes se encogen en sitios pequeños. necesitas una comunidad que piense en grande.",
      blind: "te enamoras de la siguiente idea antes de terminar la anterior.",
      pairs: "arquitecto",
      pairsWhy: "un arquitecto convierte tus ideas en sistemas, y tú le das algo que merece la pena construir."
    },
    imparable: {
      name: "el imparable",
      plural: "imparables",
      emblem: "peak",
      glaze: "no te conformas con estancarte. la persona que serás dentro de un año da bastante más miedo que la de hoy.",
      tag: "no paras de subir. te falta alguien que vaya por delante.",
      story: "te comparas con quien podrías ser, no con quien eras. lo difícil es mirar alrededor y no ver a nadie de quien aprender.",
      needs: [
        "estar cerca de gente que ya está donde tú quieres llegar",
        "un listón que suba contigo",
        "exigencia sin egos"
      ],
      close: "no te falta motivación. te falta un entorno con más nivel.",
      blind: "mueves la meta tan rápido que casi nunca te paras a disfrutar lo conseguido.",
      pairs: "anfitrion",
      pairsWhy: "un anfitrión te presenta a quien ya está en el siguiente nivel."
    },
    excepcion: {
      name: "la excepción",
      plural: "la excepción",
      emblem: "diamond",
      rare: true,
      glaze: "tus respuestas han sido inusualmente coherentes y valientes. casi nadie ve este resultado.",
      tag: "no buscas una mesa cualquiera. buscas la mesa.",
      story: "sabes exactamente quién eres, te mueves antes de que el resto esté listo y la mayoría de sitios están pensados para gente que piensa más pequeño. muy poca gente llega aquí.",
      needs: [
        "gente que esté de verdad a tu nivel, no que diga estarlo",
        "un sitio donde ser directo sea lo normal, no un riesgo",
        "personas que te obliguen a subir tu propio listón"
      ],
      close: "no necesitas más audiencia. necesitas una mesa más pequeña y más exigente.",
      blind: "cuando estás tan seguro, cuesta escuchar a la única persona que tiene razón y no está de acuerdo.",
      pairs: "arquitecto",
      pairsWhy: "un arquitecto convierte tu convicción en algo que funciona sin ti, y tu ritmo evita que juegue a lo seguro."
    }
  },

  // ---------- preguntas ----------
  // opción: [tipo | null, texto, [rasgo, peso]?]
  questions: [
    { q: "lo primero: ¿a qué te dedicas?", key: "industry", options: [
      [null, "vendo online (ecommerce, amazon, shopify)"],
      [null, "tengo una agencia o vendo servicios"],
      [null, "software, apps o ia"],
      [null, "inmobiliario"],
      [null, "inversión, trading o finanzas"],
      [null, "coaching, consultoría o formación"],
      [null, "contenido y redes"],
      [null, "hostelería o restauración"],
      [null, "otra cosa"]
    ]},
    { q: "son las 2 de la mañana y acabas de cerrar el trato del año. ¿qué haces?", options: [
      ["anfitrion", "lo suelto en el grupo de whatsapp. que se entere todo el mundo."],
      ["sigiloso", "sonrío y me voy a dormir. igual se lo cuento a alguien mañana."],
      ["imparable", "ya estoy pensando: vale, ¿y ahora qué?"],
      ["pionero", "ya tengo la cabeza en la siguiente idea."]
    ]},
    { q: "se cae una operación importante. ¿a quién llamas primero?", options: [
      ["arquitecto", "a nadie. primero quiero saber qué ha fallado."],
      ["imparable", "a alguien que ha pasado por cosas peores y salió adelante."],
      ["sigiloso", "a nadie. lo resuelvo yo solo primero."],
      ["anfitrion", "al primero que lo coja. pienso en voz alta."],
      ["anfitrion", "a mi mejor amigo."],
      ["sigiloso", "a mi madre."]
    ]},
    { q: "tu viernes noche ideal:", options: [
      ["pionero", "una conversación que acaba en un sitio rarísimo a las 3 de la mañana"],
      ["anfitrion", "una cena larga, caras nuevas y sobremesa hasta tarde"],
      ["arquitecto", "agenda despejada y el sábado ya planificado"],
      ["sigiloso", "cenar con dos personas a las que les confiaría todo"]
    ]},
    { q: "¿qué es lo que más te agota?", options: [
      ["arquitecto", "el caos y los cabos sueltos"],
      ["imparable", "la gente que ha dejado de intentarlo"],
      ["anfitrion", "estar solo y atascado con un problema"],
      ["pionero", "que me digan \"eso no va a funcionar\""]
    ]},
    { q: "alguien te dice algo que no querías oír. tú:", options: [
      ["pionero", "defiendo la idea ahora y ya lo pensaré luego"],
      ["sigiloso", "me callo, lo pienso y vuelvo con una decisión"],
      ["imparable", "lo uso de gasolina. ya verás."],
      ["arquitecto", "miro los datos. si tiene razón, lo arreglo."]
    ]},
    { q: "¿de qué te gustaría tener más, aunque no lo digas?", options: [
      ["imparable", "pruebas de que el siguiente nivel existe"],
      ["anfitrion", "gente con mi misma energía"],
      ["sigiloso", "gente que lo pille sin tener que explicarlo todo"],
      ["pionero", "gente que lleve mis ideas más lejos"]
    ]},
    { q: "dentro de cinco años, ¿cuál es el sueño?", options: [
      ["pionero", "algo que cambie cómo vive la gente"],
      ["anfitrion", "un grupo increíble de gente con la que lo construí todo"],
      ["imparable", "ser el mejor en lo mío, y que se sepa"],
      ["arquitecto", "un negocio que funcione sin mí. y una casa en la costa."]
    ]},
    { q: "¿cuánto factura tu negocio al mes, más o menos? (aquí nadie juzga)", key: "revenue", options: [
      [null, "menos de 5.000 €"],
      [null, "de 5.000 a 20.000 €"],
      [null, "de 20.000 a 50.000 €"],
      [null, "de 50.000 a 100.000 €"],
      [null, "más de 100.000 €"],
      [null, "prefiero no decirlo"]
    ]},
    { q: "sinceramente: ¿por qué entrarías en un grupo privado?", options: [
      ["imparable", "un listón más alto al que subir"],
      ["sigiloso", "unos pocos amigos de verdad, no una multitud"],
      ["pionero", "gente que piense a mi escala"],
      ["anfitrion", "una mesa a la que merezca la pena sentarse"]
    ]},
    // ----- parte 2 (opcional) -----
    { q: "¿cuánto tiempo llevas emprendiendo?", part: 2, key: "years", options: [
      [null, "estoy empezando (menos de un año)"],
      [null, "de 1 a 3 años"],
      [null, "de 3 a 7 años"],
      [null, "más de 7 años"]
    ]},
    { q: "tienes que elegir entre dos grandes oportunidades. ¿cómo decides?", part: 2, options: [
      [null, "abro un excel. primero los números.", ["mind", 2]],
      [null, "investigo a fondo y luego lo contrasto con mi instinto.", ["mind", 1]],
      [null, "miro los datos, pero al final decide la intuición.", ["mind", -1]],
      [null, "lo sé y punto. mi instinto le ha ganado a todos los excels.", ["mind", -2]]
    ]},
    { q: "¿con qué trabajo se te pasan las horas sin darte cuenta?", part: 2, options: [
      [null, "optimizando algo hasta que mejoran todos los números.", ["craft", 2]],
      [null, "creando algo bonito: una marca, un vídeo, una historia.", ["craft", -2]],
      [null, "montando un sistema que funcione solo.", ["craft", 1]],
      [null, "inventando una idea nueva de la nada.", ["craft", -1]]
    ]},
    { q: "una jugada arriesgada puede multiplicar tu negocio por 10 o costarte un año. tú:", part: 2, options: [
      [null, "espero a que las cosas estén más claras.", ["pace", -1]],
      [null, "a por ello. merece la pena.", ["pace", 2]],
      [null, "paso. lo constante gana a lo espectacular.", ["pace", -2]],
      [null, "a por ello, pero con red.", ["pace", 1]]
    ]},
    { q: "en una sala llena de desconocidos, normalmente:", part: 2, options: [
      [null, "busco a la persona que merece la pena y me quedo con ella.", ["social", -2]],
      [null, "hablo con quien tenga al lado.", ["social", 1]],
      [null, "me muevo por toda la sala y conozco a todo el mundo.", ["social", 2]],
      [null, "espero a que alguien venga a mí.", ["social", -1]]
    ]}
  ],

  // ---------- ciudades (lon, lat) ----------
  cities: {
    "Madrid": [-3.70, 40.42], "Barcelona": [2.17, 41.39], "Valencia": [-0.38, 39.47],
    "Sevilla": [-5.98, 37.39], "Málaga": [-4.42, 36.72], "Marbella": [-4.88, 36.51],
    "Bilbao": [-2.93, 43.26], "San Sebastián": [-1.98, 43.32], "Zaragoza": [-0.89, 41.65],
    "Alicante": [-0.48, 38.35], "Murcia": [-1.13, 37.99], "Palma": [2.65, 39.57],
    "Ibiza": [1.43, 38.91], "Granada": [-3.60, 37.18], "Córdoba": [-4.78, 37.89],
    "Valladolid": [-4.72, 41.65], "Vigo": [-8.72, 42.24], "A Coruña": [-8.41, 43.36],
    "Santiago de Compostela": [-8.54, 42.88], "Oviedo": [-5.85, 43.36], "Gijón": [-5.66, 43.54],
    "Santander": [-3.80, 43.46], "Pamplona": [-1.64, 42.81], "Vitoria": [-2.67, 42.85],
    "Logroño": [-2.45, 42.47], "Salamanca": [-5.66, 40.97], "Burgos": [-3.70, 42.34],
    "León": [-5.57, 42.60], "Toledo": [-4.02, 39.86], "Cádiz": [-6.29, 36.53],
    "Jerez": [-6.13, 36.69], "Almería": [-2.46, 36.84], "Castellón": [-0.05, 39.99],
    "Tarragona": [1.25, 41.12], "Girona": [2.82, 41.98], "Lleida": [0.62, 41.62],
    "Badajoz": [-6.97, 38.88], "Cáceres": [-6.37, 39.47], "Huelva": [-6.95, 37.26],
    "Benidorm": [-0.13, 38.54], "Estepona": [-5.15, 36.43], "Sant Cugat": [2.08, 41.47],
    "Pozuelo de Alarcón": [-3.81, 40.43], "Las Rozas": [-3.87, 40.49], "Alcobendas": [-3.64, 40.55],
    // Canarias (se dibujan en el recuadro)
    "Las Palmas de Gran Canaria": [-15.42, 28.12], "Santa Cruz de Tenerife": [-16.25, 28.46],
    "Adeje": [-16.73, 28.12], "Lanzarote": [-13.55, 29.0], "Fuerteventura": [-14.0, 28.4]
  },
  aliases: {
    "bcn": "Barcelona", "mad": "Madrid", "donosti": "San Sebastián", "palma de mallorca": "Palma",
    "mallorca": "Palma", "tenerife": "Santa Cruz de Tenerife", "gran canaria": "Las Palmas de Gran Canaria",
    "las palmas": "Las Palmas de Gran Canaria", "coruña": "A Coruña", "la coruña": "A Coruña",
    "valència": "Valencia", "san sebastian": "San Sebastián", "malaga": "Málaga", "cordoba": "Córdoba",
    "cadiz": "Cádiz", "almeria": "Almería", "leon": "León", "castellon": "Castellón", "caceres": "Cáceres",
    "pozuelo": "Pozuelo de Alarcón", "vitoria-gasteiz": "Vitoria", "eivissa": "Ibiza", "elche": "Alicante"
  },

  // contorno aproximado de la península (lon, lat) para el mapa de puntos
  map: {
    mainland: [[-9.3,43.0],[-8.9,43.35],[-8.2,43.7],[-7.7,43.75],[-6.0,43.6],[-4.5,43.4],[-3.5,43.45],[-2.0,43.3],[-1.8,43.38],[-1.4,43.05],[-0.7,42.8],[0.7,42.85],[1.7,42.5],[3.2,42.45],[3.2,41.9],[2.3,41.4],[1.0,41.05],[0.5,40.6],[0.0,40.0],[-0.3,39.4],[0.2,38.75],[-0.5,38.2],[-0.8,37.6],[-1.6,37.3],[-2.1,36.75],[-3.5,36.7],[-4.6,36.5],[-5.35,36.05],[-6.0,36.2],[-6.4,36.8],[-7.4,37.2],[-7.5,37.6],[-7.0,38.0],[-7.3,38.5],[-7.0,39.0],[-7.5,39.7],[-6.9,40.25],[-6.8,41.0],[-6.2,41.6],[-6.6,41.95],[-7.2,41.9],[-8.1,41.85],[-8.9,41.9],[-8.9,42.3],[-9.3,43.0]],
    islands: [[2.95,39.62,0.48,0.3],[4.1,39.97,0.28,0.12],[1.42,38.98,0.2,0.16],[1.45,38.72,0.1,0.06]],
    bounds: [-9.6, 34.0, 4.6, 44.0],
    inset: { bounds: [-18.3, 27.5, -13.2, 29.5], islands: [[-15.6,27.95,0.3,0.28],[-16.6,28.27,0.42,0.22],[-14.0,28.4,0.38,0.2],[-13.65,29.03,0.3,0.16],[-17.22,28.1,0.1,0.1],[-17.85,28.65,0.16,0.18],[-17.95,27.75,0.1,0.08]] }
  }
};
